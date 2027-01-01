use std::collections::HashMap;
use std::io::Read;
use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_ALL_ACCESS};
use winreg::RegKey;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const SERVICES_KEY: &str = r"SYSTEM\CurrentControlSet\Services";
/// Ningún proceso hijo puede dejar la aplicación esperando para siempre.
const CHILD_TIMEOUT: Duration = Duration::from_secs(120);
/// `Checkpoint-Computer` se atasca a veces durante minutos; no debe frenar los cambios.
const RESTORE_POINT_TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Hive {
    Hklm,
    Hkcu,
}

impl Hive {
    fn root(self) -> RegKey {
        RegKey::predef(match self {
            Hive::Hklm => HKEY_LOCAL_MACHINE,
            Hive::Hkcu => HKEY_CURRENT_USER,
        })
    }

    pub fn label(self) -> &'static str {
        match self {
            Hive::Hklm => "HKLM",
            Hive::Hkcu => "HKCU",
        }
    }
}

/// Estado concreto de un ajuste. Lo mismo sirve para aplicar un cambio que para restaurar un respaldo.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Setting {
    Service { name: String, start: u32 },
    Task { path: String, enabled: bool },
    Reg { hive: Hive, path: String, name: String, value: Option<u32> },
    RegStr { hive: Hive, path: String, name: String, value: Option<String> },
}

impl Setting {
    pub fn describe(&self) -> String {
        match self {
            Setting::Service { start, .. } => start_label(*start).to_string(),
            Setting::Task { enabled: true, .. } => "Habilitada".into(),
            Setting::Task { enabled: false, .. } => "Deshabilitada".into(),
            Setting::Reg { value: Some(v), .. } => v.to_string(),
            Setting::Reg { value: None, .. } => "(sin valor)".into(),
            Setting::RegStr { value: Some(v), .. } if v.is_empty() => "(activo)".into(),
            Setting::RegStr { value: Some(v), .. } => v.clone(),
            Setting::RegStr { value: None, .. } => "(sin valor)".into(),
        }
    }
}

pub fn start_label(start: u32) -> &'static str {
    match start {
        0 => "Arranque",
        1 => "Sistema",
        2 => "Automático",
        3 => "Manual",
        4 => "Deshabilitado",
        _ => "?",
    }
}

pub fn read_reg(hive: Hive, path: &str, name: &str) -> Option<u32> {
    hive.root().open_subkey(path).ok()?.get_value(name).ok()
}

/// `None` si el valor existe con otro tipo: restaurar lo borraría, así que la política se omite.
pub fn read_policy(hive: Hive, path: &str, name: &str) -> Option<Option<u32>> {
    let Some(key) = hive.root().open_subkey(path).ok() else { return Some(None) };
    match key.get_value(name) {
        Ok(v) => Some(Some(v)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Some(None),
        Err(_) => None,
    }
}

/// Variante REG_SZ de `read_policy`. Si `name` está vacío lee el valor predeterminado de la clave.
pub fn read_policy_str(hive: Hive, path: &str, name: &str) -> Option<Option<String>> {
    let Some(key) = hive.root().open_subkey(path).ok() else { return Some(None) };
    match key.get_value::<String, _>(name) {
        Ok(v) => Some(Some(v)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Some(None),
        Err(_) => None,
    }
}

/// Número de compilación de Windows (ej. 19045 en Win10, 22631 en Win11 23H2, 26100 en 24H2).
pub fn windows_build() -> u32 {
    let Ok(key) = Hive::Hklm.root().open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion") else {
        return 0;
    };
    key.get_value::<String, _>("CurrentBuildNumber")
        .ok()
        .and_then(|s| s.trim().parse::<u32>().ok())
        .unwrap_or(0)
}

pub fn brave_installed() -> bool {
    ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
        .into_iter()
        .filter_map(std::env::var_os)
        .map(|base| {
            std::path::PathBuf::from(base)
                .join("BraveSoftware")
                .join("Brave-Browser")
                .join("Application")
                .join("brave.exe")
        })
        .any(|exe| exe.is_file())
}

pub fn service_start(name: &str) -> Option<u32> {
    read_reg(Hive::Hklm, &format!(r"{SERVICES_KEY}\{name}"), "Start")
}

pub fn apply(setting: &Setting) -> Result<String, String> {
    match setting {
        Setting::Service { name, start } => set_service(name, *start),
        Setting::Task { path, enabled } => {
            let flag = if *enabled { "/ENABLE" } else { "/DISABLE" };
            run("schtasks", &["/Change", "/TN", path, flag]).map(|_| "Cambiado".into())
        }
        Setting::Reg { hive, path, name, value } => set_reg(*hive, path, name, *value),
        Setting::RegStr { hive, path, name, value } => set_reg_str(*hive, path, name, value.as_deref()),
    }
}

fn set_reg(hive: Hive, path: &str, name: &str, value: Option<u32>) -> Result<String, String> {
    match value {
        Some(v) => {
            let (key, _) = hive.root().create_subkey(path).map_err(|e| e.to_string())?;
            key.set_value(name, &v).map_err(|e| e.to_string())?;
        }
        None => {
            // Restaurar "sin valor" es borrar el valor; si la clave no existe ya está restaurado.
            if let Ok(key) = hive.root().open_subkey_with_flags(path, KEY_ALL_ACCESS) {
                let _ = key.delete_value(name);
            }
        }
    }
    Ok("Cambiado".into())
}

fn set_reg_str(hive: Hive, path: &str, name: &str, value: Option<&str>) -> Result<String, String> {
    match value {
        Some(v) => {
            let (key, _) = hive.root().create_subkey(path).map_err(|e| e.to_string())?;
            key.set_value(name, &v).map_err(|e| e.to_string())?;
        }
        None => {
            if name.is_empty() {
                // Para claves de presencia como InprocServer32, restaurar es quitar la subclave hoja.
                let _ = hive.root().delete_subkey(path);
            } else if let Ok(key) = hive.root().open_subkey_with_flags(path, KEY_ALL_ACCESS) {
                let _ = key.delete_value(name);
            }
        }
    }
    Ok("Cambiado".into())
}

fn set_service(name: &str, start: u32) -> Result<String, String> {
    let path = format!(r"{SERVICES_KEY}\{name}");
    let written = Hive::Hklm
        .root()
        .open_subkey_with_flags(&path, KEY_ALL_ACCESS)
        .and_then(|k| k.set_value("Start", &start))
        .is_ok();

    let status = if written {
        "Cambiado"
    } else {
        // Algunas claves están protegidas por WRP (ej. TrkWks); el SCM sí puede cambiarlas.
        let mode = ["boot", "system", "auto", "demand", "disabled"]
            .get(start as usize)
            .ok_or("valor Start inválido")?;
        let _ = run("sc.exe", &["config", name, "start=", mode]);
        if service_start(name) != Some(start) {
            return Err("acceso denegado (registro y sc.exe)".into());
        }
        "Cambiado (vía sc.exe)"
    };

    // Los drivers no se detienen en caliente; surten efecto al reiniciar.
    let is_driver = read_reg(Hive::Hklm, &path, "Type").is_some_and(|t| t & 0x3 != 0);
    if start == crate::catalog::DISABLED && !is_driver {
        let _ = run("sc.exe", &["stop", name]);
    } else if start == 2 && !is_driver {
        // Automático no arranca el servicio hasta el próximo inicio; si ya corre, sc.exe falla y se ignora.
        let _ = run("sc.exe", &["start", name]);
    }
    Ok(status.into())
}

#[derive(Deserialize)]
struct TaskRow {
    p: String,
    e: bool,
}

/// Ruta completa de cada tarea programada → habilitada.
pub fn task_states() -> Result<HashMap<String, bool>, String> {
    let json = powershell(
        "ConvertTo-Json -Compress -InputObject @(Get-ScheduledTask | ForEach-Object { \
         [pscustomobject]@{ p = $_.TaskPath + $_.TaskName; e = [bool]$_.Settings.Enabled } })",
    )?;
    let rows: Vec<TaskRow> = serde_json::from_str(&json).map_err(|e| e.to_string())?;
    Ok(rows.into_iter().map(|r| (r.p, r.e)).collect())
}

/// (portátil, tiene HDD) en una sola consulta. Si falla, se asume portátil y HDD: lo más prudente.
pub fn device() -> (bool, bool) {
    let script = "$c = @(Get-CimInstance Win32_SystemEnclosure).ChassisTypes; \
        $p = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue).Count -gt 0 -or \
             @($c | Where-Object { 8, 9, 10, 14, 30, 31, 32 -contains $_ }).Count -gt 0; \
        $h = @(Get-PhysicalDisk | Where-Object MediaType -eq 'HDD').Count -gt 0; \
        '{0}|{1}' -f $p, $h";
    powershell(script).map_or((true, true), |out| parse_device(&out))
}

/// Marcas `True`/`False` separadas por `|`; cualquier otra cosa cae en el lado prudente.
fn parse_device(out: &str) -> (bool, bool) {
    let mut parts = out.trim().split('|');
    (parts.next() != Some("False"), parts.next() != Some("False"))
}

pub fn installed_ram_kb() -> u32 {
    let mut kb = 0u64;
    unsafe { windows_sys::Win32::System::SystemInformation::GetPhysicallyInstalledSystemMemory(&mut kb) };
    kb.min(u32::MAX as u64) as u32
}

/// Devuelve un texto para el registro de actividad; nunca bloquea la aplicación de cambios.
pub fn create_restore_point() -> String {
    let script = "$a = @(Get-ComputerRestorePoint -ErrorAction SilentlyContinue).Count; \
        Checkpoint-Computer -Description 'Antes de EZ-Tune' -RestorePointType MODIFY_SETTINGS; \
        if (@(Get-ComputerRestorePoint).Count -gt $a) { 'creado' } else { 'omitido' }";
    match powershell_within(script, RESTORE_POINT_TIMEOUT).as_deref() {
        Ok("creado") => "Punto de restauración creado.".into(),
        Ok(_) => "Windows no creó un punto nuevo (límite de 24 h o Protección del sistema apagada).".into(),
        Err(e) => format!("No se pudo crear el punto de restauración: {e}"),
    }
}

pub fn powershell(script: &str) -> Result<String, String> {
    powershell_within(script, CHILD_TIMEOUT)
}

pub fn powershell_within(script: &str, limit: Duration) -> Result<String, String> {
    let full = format!(
        "[Console]::OutputEncoding = [Text.Encoding]::UTF8; $ErrorActionPreference = 'Stop'; {script}"
    );
    run_within(
        "powershell",
        &["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &full],
        limit,
    )
}

fn run(exe: &str, args: &[&str]) -> Result<String, String> {
    run_within(exe, args, CHILD_TIMEOUT)
}

/// `output()` espera a que el hijo cierre sus tuberías y no tiene plazo: un
/// `Checkpoint-Computer` atascado dejaba "Aplicar cambios" animando para siempre.
fn run_within(exe: &str, args: &[&str], limit: Duration) -> Result<String, String> {
    let mut child = Command::new(exe)
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("{exe}: {e}"))?;

    let (tx, rx) = mpsc::channel();
    read_pipe(child.stdout.take(), false, tx.clone());
    read_pipe(child.stderr.take(), true, tx);

    let deadline = Instant::now() + limit;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Some(status),
            Ok(None) if Instant::now() >= deadline => {
                let _ = child.kill();
                let _ = child.wait();
                break None;
            }
            Ok(None) => thread::sleep(Duration::from_millis(50)),
            Err(e) => return Err(format!("{exe}: {e}")),
        }
    };

    // Tras matar al hijo se lee lo que haya; si un nieto retuviera la tubería, no se espera más.
    let (mut stdout, mut stderr) = (Vec::new(), Vec::new());
    let until = Instant::now() + Duration::from_secs(1);
    for _ in 0..2 {
        match rx.recv_timeout(until.saturating_duration_since(Instant::now())) {
            Ok((true, buf)) => stderr = buf,
            Ok((false, buf)) => stdout = buf,
            Err(_) => break,
        }
    }

    let Some(status) = status else {
        return Err(format!("{exe}: no respondió en {} s", limit.as_secs()));
    };
    let stdout = String::from_utf8_lossy(&stdout).trim().to_string();
    if status.success() {
        Ok(stdout)
    } else {
        let stderr = String::from_utf8_lossy(&stderr).trim().to_string();
        Err(if stderr.is_empty() { stdout } else { stderr })
    }
}

fn read_pipe(stream: Option<impl Read + Send + 'static>, is_err: bool, tx: mpsc::Sender<(bool, Vec<u8>)>) {
    let Some(mut stream) = stream else { return };
    thread::spawn(move || {
        let mut buf = Vec::new();
        let _ = stream.read_to_end(&mut buf);
        let _ = tx.send((is_err, buf));
    });
}

pub fn is_admin() -> bool {
    unsafe { windows_sys::Win32::UI::Shell::IsUserAnAdmin() != 0 }
}

/// Relanza el ejecutable con UAC. Devuelve false si el usuario canceló.
pub fn relaunch_as_admin() -> bool {
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let Ok(exe) = std::env::current_exe() else { return false };
    let (verb, file) = (wide("runas"), wide(&exe.to_string_lossy()));
    let h = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    h as isize > 32
}

pub fn local_timestamp() -> String {
    let mut t: windows_sys::Win32::Foundation::SYSTEMTIME = unsafe { std::mem::zeroed() };
    unsafe { windows_sys::Win32::System::SystemInformation::GetLocalTime(&mut t) };
    format!(
        "{:04}{:02}{:02}-{:02}{:02}{:02}",
        t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn device_flags_se_leen_y_lo_raro_cae_en_el_lado_prudente() {
        assert_eq!(parse_device("True|False"), (true, false));
        assert_eq!(parse_device("False|True"), (false, true));
        assert_eq!(parse_device("True|True"), (true, true));
        assert_eq!(parse_device("False|False"), (false, false));
        assert_eq!(parse_device("basura"), (true, true));
    }

    #[test]
    fn un_hijo_colgado_no_deja_la_app_esperando() {
        let start = Instant::now();
        let err = run_within(
            "powershell",
            &["-NoProfile", "-NonInteractive", "-Command", "Start-Sleep -Seconds 60"],
            Duration::from_secs(1),
        )
        .unwrap_err();

        assert!(err.contains("no respondió"), "{err}");
        assert!(start.elapsed() < Duration::from_secs(15), "tardó {:?}", start.elapsed());
    }

    #[test]
    fn el_hijo_no_espera_entrada() {
        // Sin stdin cerrado, leer la entrada se queda esperando y la aplicación nunca termina.
        let out = run_within(
            "powershell",
            &["-NoProfile", "-NonInteractive", "-Command", "[Console]::In.ReadToEnd(); 'ok'"],
            Duration::from_secs(20),
        );

        assert_eq!(out.unwrap(), "ok");
    }
}
