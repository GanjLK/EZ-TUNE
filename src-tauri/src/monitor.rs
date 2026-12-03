use std::mem::size_of;
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use windows_sys::Win32::Foundation::FILETIME;
use windows_sys::Win32::Storage::FileSystem::{
    GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives,
};
use windows_sys::Win32::System::Services::{
    CloseServiceHandle, EnumServicesStatusExW, OpenSCManagerW, ENUM_SERVICE_STATUS_PROCESSW,
    SC_ENUM_PROCESS_INFO, SC_MANAGER_ENUMERATE_SERVICE, SERVICE_RUNNING, SERVICE_STATE_ALL,
    SERVICE_WIN32,
};
use windows_sys::Win32::System::SystemInformation::{
    GetTickCount64, GlobalMemoryStatusEx, MEMORYSTATUSEX,
};
use windows_sys::Win32::System::Threading::GetSystemTimes;

use crate::catalog;

const DRIVE_FIXED: u32 = 3;

static PREV_CPU: Mutex<Option<(u64, u64, u64)>> = Mutex::new(None);

pub struct DiskMetric {
    pub drive: String,
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub free_bytes: u64,
    pub percent: f32,
}

pub struct RunningService {
    pub name: String,
    pub display_name: String,
    pub pid: u32,
    pub optimizable: bool,
}

pub struct Metrics {
    pub cpu_percent: f32,
    pub ram_used_bytes: u64,
    pub ram_total_bytes: u64,
    pub ram_percent: f32,
    pub uptime_secs: u64,
    pub running_services: usize,
    pub total_services: usize,
    pub disks: Vec<DiskMetric>,
    pub services: Vec<RunningService>,
}

fn filetime_to_u64(ft: FILETIME) -> u64 {
    ((ft.dwHighDateTime as u64) << 32) | (ft.dwLowDateTime as u64)
}

fn read_system_times() -> Option<(u64, u64, u64)> {
    let mut idle = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
    let mut kernel = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
    let mut user = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
    let ok = unsafe { GetSystemTimes(&mut idle, &mut kernel, &mut user) };
    (ok != 0).then(|| (filetime_to_u64(idle), filetime_to_u64(kernel), filetime_to_u64(user)))
}

fn cpu_percent_from_deltas(prev: (u64, u64, u64), curr: (u64, u64, u64)) -> f32 {
    let idle = curr.0.saturating_sub(prev.0);
    let kernel = curr.1.saturating_sub(prev.1);
    let user = curr.2.saturating_sub(prev.2);
    // GetSystemTimes incluye el tiempo idle dentro de kernel.
    let total = kernel.saturating_add(user);
    if total == 0 {
        return 0.0;
    }
    let busy = total.saturating_sub(idle);
    ((busy as f64 / total as f64) * 100.0).clamp(0.0, 100.0) as f32
}

fn percent(used: u64, total: u64) -> f32 {
    if total == 0 {
        return 0.0;
    }
    ((used as f64 / total as f64) * 100.0).clamp(0.0, 100.0) as f32
}

fn cpu_usage() -> f32 {
    let prev = PREV_CPU.lock().ok().and_then(|g| *g);
    let prev = match prev {
        Some(p) => p,
        None => {
            let Some(first) = read_system_times() else { return 0.0 };
            thread::sleep(Duration::from_millis(120));
            first
        }
    };
    let Some(curr) = read_system_times() else { return 0.0 };
    if let Ok(mut guard) = PREV_CPU.lock() {
        *guard = Some(curr);
    }
    cpu_percent_from_deltas(prev, curr)
}

fn memory_usage() -> (u64, u64, f32) {
    let mut status: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
    status.dwLength = size_of::<MEMORYSTATUSEX>() as u32;
    let ok = unsafe { GlobalMemoryStatusEx(&mut status) };
    if ok == 0 {
        return (0, 0, 0.0);
    }
    let total = status.ullTotalPhys;
    let used = total.saturating_sub(status.ullAvailPhys);
    (used, total, percent(used, total))
}

fn fixed_disks() -> Vec<DiskMetric> {
    let mask = unsafe { GetLogicalDrives() };
    let mut disks = Vec::new();
    for idx in 0..26u32 {
        if (mask & (1 << idx)) == 0 {
            continue;
        }
        let letter = (b'A' + idx as u8) as char;
        let drive = format!("{letter}:\\");
        let wide: Vec<u16> = drive.encode_utf16().chain(Some(0)).collect();
        let dtype = unsafe { GetDriveTypeW(wide.as_ptr()) };
        if dtype != DRIVE_FIXED {
            continue;
        }
        let (mut avail, mut total, mut free) = (0u64, 0u64, 0u64);
        let ok = unsafe {
            GetDiskFreeSpaceExW(wide.as_ptr(), &mut avail, &mut total, &mut free)
        };
        if ok == 0 || total == 0 {
            continue;
        }
        let used = total.saturating_sub(free);
        disks.push(DiskMetric {
            drive,
            total_bytes: total,
            used_bytes: used,
            free_bytes: free,
            percent: percent(used, total),
        });
    }
    disks
}

unsafe fn read_wide_ptr(ptr: *const u16) -> String {
    if ptr.is_null() {
        return String::new();
    }
    let mut len = 0usize;
    while unsafe { *ptr.add(len) } != 0 {
        len += 1;
    }
    let slice = unsafe { std::slice::from_raw_parts(ptr, len) };
    String::from_utf16_lossy(slice)
}

fn is_optimizable(name: &str) -> bool {
    catalog::SERVICES.iter().any(|s| s.name.eq_ignore_ascii_case(name))
        || catalog::SYSMAIN.name.eq_ignore_ascii_case(name)
}

fn enum_services() -> Result<(usize, Vec<RunningService>), String> {
    let scm = unsafe { OpenSCManagerW(std::ptr::null(), std::ptr::null(), SC_MANAGER_ENUMERATE_SERVICE) };
    if scm.is_null() {
        return Err("No se pudo abrir el administrador de servicios de Windows.".into());
    }

    let result = (|| {
        let mut needed = 0u32;
        let mut count = 0u32;
        let mut resume = 0u32;
        unsafe {
            EnumServicesStatusExW(
                scm,
                SC_ENUM_PROCESS_INFO,
                SERVICE_WIN32,
                SERVICE_STATE_ALL,
                std::ptr::null_mut(),
                0,
                &mut needed,
                &mut count,
                &mut resume,
                std::ptr::null(),
            );
        }
        if needed == 0 {
            return Ok((0, Vec::new()));
        }

        let mut words = vec![0u64; (needed as usize).div_ceil(size_of::<u64>())];
        let buf_len = (words.len() * size_of::<u64>()) as u32;
        resume = 0;
        let ok = unsafe {
            EnumServicesStatusExW(
                scm,
                SC_ENUM_PROCESS_INFO,
                SERVICE_WIN32,
                SERVICE_STATE_ALL,
                words.as_mut_ptr().cast::<u8>(),
                buf_len,
                &mut needed,
                &mut count,
                &mut resume,
                std::ptr::null(),
            )
        };
        if ok == 0 {
            return Err("No se pudieron enumerar los servicios activos.".into());
        }

        let entries = unsafe {
            std::slice::from_raw_parts(
                words.as_ptr().cast::<ENUM_SERVICE_STATUS_PROCESSW>(),
                count as usize,
            )
        };

        let total_services = entries.len();
        let mut running = Vec::new();
        for item in entries {
            if item.ServiceStatusProcess.dwCurrentState != SERVICE_RUNNING {
                continue;
            }
            let name = unsafe { read_wide_ptr(item.lpServiceName) };
            let display = unsafe { read_wide_ptr(item.lpDisplayName) };
            let display_name = if display.is_empty() { name.clone() } else { display };
            let optimizable = is_optimizable(&name);
            running.push(RunningService {
                name,
                display_name,
                pid: item.ServiceStatusProcess.dwProcessId,
                optimizable,
            });
        }

        running.sort_by(|a, b| {
            b.optimizable
                .cmp(&a.optimizable)
                .then_with(|| a.display_name.to_lowercase().cmp(&b.display_name.to_lowercase()))
        });
        Ok((total_services, running))
    })();

    unsafe {
        CloseServiceHandle(scm);
    }
    result
}

pub fn collect() -> Result<Metrics, String> {
    let cpu_percent = cpu_usage();
    let (ram_used_bytes, ram_total_bytes, ram_percent) = memory_usage();
    let uptime_secs = unsafe { GetTickCount64() } / 1000;
    let disks = fixed_disks();
    let (total_services, services) = enum_services()?;
    let running_services = services.len();

    Ok(Metrics {
        cpu_percent,
        ram_used_bytes,
        ram_total_bytes,
        ram_percent,
        uptime_secs,
        running_services,
        total_services,
        disks,
        services,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cpu_percent_from_deltas_handles_normal_idle_and_zero_delta() {
        assert_eq!(cpu_percent_from_deltas((100, 200, 100), (100, 200, 100)), 0.0);
        // kernel_delta = 100 (incluye 75 idle -> 25 busy), user_delta = 25 -> 50/125 = 40%
        let pct = cpu_percent_from_deltas((100, 200, 100), (175, 300, 125));
        assert!((pct - 40.0).abs() < 0.01, "pct={pct}");
        // 100% idle
        let idle = cpu_percent_from_deltas((0, 0, 0), (100, 100, 0));
        assert_eq!(idle, 0.0);
    }

    #[test]
    fn percent_clamps_and_handles_zero_total() {
        assert_eq!(percent(50, 0), 0.0);
        assert_eq!(percent(200, 100), 100.0);
        assert!((percent(8, 16) - 50.0).abs() < 0.01);
    }
}
