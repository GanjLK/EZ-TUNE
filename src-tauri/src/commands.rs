use std::path::PathBuf;

use serde::Serialize;
use tauri::Emitter;

use crate::appx;
use crate::backup;
use crate::brave;
use crate::catalog::Risk;
use crate::chromium;
use crate::cleanup;
use crate::edge;
use crate::monitor;
use crate::plan::{self, Group, Snapshot};
use crate::system;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Change {
    id: String,
    group: &'static str,
    label: String,
    title: String,
    description: String,
    risk: &'static str,
    before: String,
    after: String,
    pending: bool,
    selected: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemResult {
    id: String,
    ok: bool,
    message: String,
}

#[derive(Serialize)]
pub struct ApplyReport {
    results: Vec<ItemResult>,
    log: Vec<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplyProgress {
    step: &'static str,
    done: usize,
    total: usize,
    label: String,
}

fn emit_progress(app: &tauri::AppHandle, step: &'static str, done: usize, total: usize, label: &str) {
    let _ = app.emit("apply-progress", ApplyProgress { step, done, total, label: label.into() });
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    path: String,
    name: String,
    count: Option<usize>,
    error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppPackage {
    name: String,
    full_name: String,
    suggested: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    laptop: bool,
    has_hdd: bool,
    summary: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EdgeStatus {
    installed: bool,
    version: Option<String>,
    blocked: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChromiumStatus {
    installed: bool,
    version: Option<String>,
    path: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BraveStatus {
    installed: bool,
    version: Option<String>,
    path: Option<String>,
    debloated: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskMetric {
    drive: String,
    total_bytes: u64,
    used_bytes: u64,
    free_bytes: u64,
    percent: f32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunningService {
    name: String,
    display_name: String,
    pid: u32,
    optimizable: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemMetrics {
    cpu_percent: f32,
    ram_used_bytes: u64,
    ram_total_bytes: u64,
    ram_percent: f32,
    uptime_secs: u64,
    running_services: usize,
    total_services: usize,
    disks: Vec<DiskMetric>,
    services: Vec<RunningService>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupItem {
    id: String,
    title: String,
    description: String,
    path: String,
    size_bytes: u64,
    file_count: u64,
    suggested: bool,
    caution: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResult {
    id: String,
    ok: bool,
    freed_bytes: u64,
    remaining_bytes: u64,
    message: String,
}

impl Change {
    fn from(change: plan::Change) -> Self {
        let pending = change.pending();
        Self {
            id: id(&change),
            group: group_name(change.group),
            label: change.label,
            title: change.title,
            description: change.description,
            risk: risk_name(change.risk),
            before: change.before.describe(),
            after: change.after.describe(),
            pending,
            selected: change.selected,
        }
    }
}

fn id(change: &plan::Change) -> String {
    format!("{}:{}", group_name(change.group), change.label)
}

fn group_name(group: Group) -> &'static str {
    match group {
        Group::Services => "services",
        Group::Tasks => "tasks",
        Group::Privacy => "privacy",
    }
}

fn risk_name(risk: Risk) -> &'static str {
    match risk {
        Risk::Safe => "safe",
        Risk::Aggressive => "aggressive",
    }
}

#[tauri::command]
pub async fn scan(maximo: bool) -> Result<Vec<Change>, String> {
    blocking(move || {
        let snapshot = Snapshot::capture()?;
        Ok(plan::build(&snapshot, maximo).into_iter().map(Change::from).collect())
    })
    .await
}

#[tauri::command]
pub async fn apply(app: tauri::AppHandle, ids: Vec<String>, maximo: bool) -> Result<ApplyReport, String> {
    blocking(move || {
        let snapshot = Snapshot::capture()?;
        let jobs: Vec<(String, plan::Change)> = plan::build(&snapshot, maximo)
            .into_iter()
            .filter(|c| c.pending() && ids.contains(&id(c)))
            .map(|c| (id(&c), c))
            .collect();
        let total = jobs.len();

        let mut log = Vec::new();
        let before = jobs.iter().map(|(_, c)| c.before.clone()).collect();
        emit_progress(&app, "backup", 0, 0, "");
        match backup::save(before) {
            Ok(path) => log.push(format!("Respaldo guardado en {}", path.display())),
            Err(e) => {
                log.push(format!("No se pudo guardar el respaldo, no se aplicó nada: {e}"));
                emit_progress(&app, "done", 0, 0, "");
                return Ok(ApplyReport { results: Vec::new(), log });
            }
        }

        emit_progress(&app, "restorePoint", 0, 0, "");
        log.push(system::create_restore_point());
        let results = jobs
            .into_iter()
            .enumerate()
            .map(|(done, (id, change))| {
                emit_progress(&app, "apply", done, total, &change.title);
                let (ok, message) = match system::apply(&change.after) {
                    Ok(message) => (true, message),
                    Err(message) => (false, message),
                };
                ItemResult { id, ok, message }
            })
            .collect();
        log.push("Listo. Reinicia el equipo para que todo surta efecto.".into());
        emit_progress(&app, "done", 0, 0, "");
        Ok(ApplyReport { results, log })
    })
    .await
}

#[tauri::command]
pub async fn list_backups() -> Result<Vec<BackupInfo>, String> {
    blocking(|| {
        Ok(backup::list()
            .into_iter()
            .map(|path| {
                let (count, error) = match backup::load(&path) {
                    Ok(b) => (Some(b.settings.len()), None),
                    Err(e) => (None, Some(e)),
                };
                BackupInfo {
                    name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
                    path: path.display().to_string(),
                    count,
                    error,
                }
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn restore(path: String) -> Result<Vec<String>, String> {
    blocking(move || {
        let path = PathBuf::from(path);
        let backup = backup::load(&path)?;
        let mut log = vec![format!("Restaurando {}", path.display())];
        for setting in &backup.settings {
            if let Err(e) = system::apply(setting) {
                log.push(format!("Error en {setting:?}: {e}"));
            }
        }
        log.push(format!(
            "Restaurados {} ajustes. Reinicia para completar.",
            backup.settings.len()
        ));
        Ok(log)
    })
    .await
}

#[tauri::command]
pub async fn open_backups_folder() -> Result<(), String> {
    blocking(|| {
        std::fs::create_dir_all(backup::dir()).map_err(|e| e.to_string())?;
        std::process::Command::new("explorer")
            .arg(backup::dir())
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("explorer: {e}"))
    })
    .await
}

#[tauri::command]
pub async fn list_apps() -> Result<Vec<AppPackage>, String> {
    blocking(|| {
        Ok(appx::list()?
            .into_iter()
            .map(|app| AppPackage {
                name: app.name,
                full_name: app.full_name,
                suggested: app.suggested,
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn remove_apps(full_names: Vec<String>) -> Result<Vec<ItemResult>, String> {
    blocking(move || {
        Ok(full_names
            .into_iter()
            .map(|id| {
                let (ok, message) = match appx::remove(&id) {
                    Ok(message) => (true, message),
                    Err(message) => (false, message),
                };
                ItemResult { id, ok, message }
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn device_info() -> Result<DeviceInfo, String> {
    blocking(|| {
        let (laptop, has_hdd) = system::device();
        let equipo = if laptop { "Portátil" } else { "Torre" };
        let disco = if has_hdd { "HDD" } else { "SSD" };
        Ok(DeviceInfo { laptop, has_hdd, summary: format!("{equipo} con {disco}") })
    })
    .await
}

#[tauri::command]
pub async fn edge_status() -> Result<EdgeStatus, String> {
    blocking(|| {
        let status = edge::status();
        Ok(EdgeStatus {
            installed: status.installed,
            version: status.version,
            blocked: status.blocked,
        })
    })
    .await
}

#[tauri::command]
pub async fn remove_edge(remove_profile: Option<bool>) -> Result<Vec<String>, String> {
    let remove_profile = remove_profile.unwrap_or(false);
    blocking(move || edge::remove(remove_profile)).await
}

#[tauri::command]
pub async fn scan_cleanup() -> Result<Vec<CleanupItem>, String> {
    blocking(|| {
        Ok(cleanup::scan()
            .into_iter()
            .map(|item| CleanupItem {
                id: item.id,
                title: item.title,
                description: item.description,
                path: item.path,
                size_bytes: item.size_bytes,
                file_count: item.file_count,
                suggested: item.suggested,
                caution: item.caution,
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn run_cleanup(ids: Vec<String>) -> Result<Vec<CleanupResult>, String> {
    blocking(move || {
        Ok(cleanup::clean(&ids)
            .into_iter()
            .map(|res| CleanupResult {
                id: res.id,
                ok: res.ok,
                freed_bytes: res.freed_bytes,
                remaining_bytes: res.remaining_bytes,
                message: res.message,
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn chromium_status() -> Result<ChromiumStatus, String> {
    blocking(|| {
        let status = chromium::status();
        Ok(ChromiumStatus {
            installed: status.installed,
            version: status.version,
            path: status.path,
        })
    })
    .await
}

#[tauri::command]
pub async fn install_chromium() -> Result<Vec<String>, String> {
    blocking(chromium::install).await
}

#[tauri::command]
pub async fn brave_status() -> Result<BraveStatus, String> {
    blocking(|| {
        let status = brave::status();
        Ok(BraveStatus {
            installed: status.installed,
            version: status.version,
            path: status.path,
            debloated: status.debloated,
        })
    })
    .await
}

#[tauri::command]
pub async fn install_brave(debloat: Option<bool>) -> Result<Vec<String>, String> {
    let debloat = debloat.unwrap_or(true);
    blocking(move || brave::install(debloat)).await
}

#[tauri::command]
pub async fn system_metrics() -> Result<SystemMetrics, String> {
    blocking(|| {
        let m = monitor::collect()?;
        Ok(SystemMetrics {
            cpu_percent: m.cpu_percent,
            ram_used_bytes: m.ram_used_bytes,
            ram_total_bytes: m.ram_total_bytes,
            ram_percent: m.ram_percent,
            uptime_secs: m.uptime_secs,
            running_services: m.running_services,
            total_services: m.total_services,
            disks: m
                .disks
                .into_iter()
                .map(|d| DiskMetric {
                    drive: d.drive,
                    total_bytes: d.total_bytes,
                    used_bytes: d.used_bytes,
                    free_bytes: d.free_bytes,
                    percent: d.percent,
                })
                .collect(),
            services: m
                .services
                .into_iter()
                .map(|s| RunningService {
                    name: s.name,
                    display_name: s.display_name,
                    pid: s.pid,
                    optimizable: s.optimizable,
                })
                .collect(),
        })
    })
    .await
}

async fn blocking<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(job).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progreso_usa_las_claves_del_contrato() {
        let apply = ApplyProgress { step: "apply", done: 1, total: 3, label: "Telemetría".into() };
        let done = ApplyProgress { step: "done", done: 0, total: 0, label: String::new() };
        assert_eq!(
            serde_json::to_string(&apply).unwrap(),
            r#"{"step":"apply","done":1,"total":3,"label":"Telemetría"}"#
        );
        assert_eq!(
            serde_json::to_string(&done).unwrap(),
            r#"{"step":"done","done":0,"total":0,"label":""}"#
        );
    }

    #[test]
    fn edge_status_usa_camel_case() {
        let status = EdgeStatus { installed: true, version: Some("131.0".into()), blocked: false };
        assert_eq!(
            serde_json::to_string(&status).unwrap(),
            r#"{"installed":true,"version":"131.0","blocked":false}"#
        );
    }

    #[test]
    fn chromium_status_usa_camel_case() {
        let status = ChromiumStatus {
            installed: true,
            version: Some("131.0".into()),
            path: Some(r"C:\Program Files\Chromium\Application\chrome.exe".into()),
        };
        assert_eq!(
            serde_json::to_string(&status).unwrap(),
            r#"{"installed":true,"version":"131.0","path":"C:\\Program Files\\Chromium\\Application\\chrome.exe"}"#
        );
    }

    #[test]
    fn system_metrics_usa_camel_case() {
        let metrics = SystemMetrics {
            cpu_percent: 12.5,
            ram_used_bytes: 800,
            ram_total_bytes: 1600,
            ram_percent: 50.0,
            uptime_secs: 3600,
            running_services: 1,
            total_services: 100,
            disks: vec![DiskMetric {
                drive: r"C:\".into(),
                total_bytes: 1000,
                used_bytes: 400,
                free_bytes: 600,
                percent: 40.0,
            }],
            services: vec![RunningService {
                name: "DiagTrack".into(),
                display_name: "Telemetría".into(),
                pid: 420,
                optimizable: true,
            }],
        };
        let json = serde_json::to_string(&metrics).unwrap();
        assert!(json.contains(r#""cpuPercent":12.5"#));
        assert!(json.contains(r#""ramUsedBytes":800"#));
        assert!(json.contains(r#""runningServices":1"#));
        assert!(json.contains(r#""displayName":"Telemetría""#));
    }

    #[test]
    fn cleanup_usa_camel_case() {
        let item = CleanupItem {
            id: "user_temp".into(),
            title: "Temporales".into(),
            description: "Desc".into(),
            path: r"C:\Temp".into(),
            size_bytes: 1024,
            file_count: 3,
            suggested: true,
            caution: false,
        };
        let res = CleanupResult {
            id: "user_temp".into(),
            ok: true,
            freed_bytes: 1024,
            remaining_bytes: 0,
            message: "OK".into(),
        };
        let item_json = serde_json::to_string(&item).unwrap();
        let res_json = serde_json::to_string(&res).unwrap();
        assert!(item_json.contains(r#""sizeBytes":1024"#));
        assert!(item_json.contains(r#""fileCount":3"#));
        assert!(res_json.contains(r#""freedBytes":1024"#));
        assert!(res_json.contains(r#""remainingBytes":0"#));
    }

    #[test]
    fn brave_status_usa_camel_case() {
        let status = BraveStatus {
            installed: true,
            version: Some("132.1.74.50".into()),
            path: Some(r"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe".into()),
            debloated: true,
        };
        let json = serde_json::to_string(&status).unwrap();
        assert!(json.contains(r#""installed":true"#));
        assert!(json.contains(r#""debloated":true"#));
    }
}
