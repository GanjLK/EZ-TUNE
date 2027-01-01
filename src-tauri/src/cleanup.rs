use std::fs;
use std::path::{Path, PathBuf};

use crate::{brave, chromium, edge, system};

#[derive(Clone, Debug)]
pub struct CleanupItem {
    pub id: String,
    pub title: String,
    pub description: String,
    pub path: String,
    pub size_bytes: u64,
    pub file_count: u64,
    pub suggested: bool,
    pub caution: bool,
}

#[derive(Clone, Debug)]
pub struct CleanupResult {
    pub id: String,
    pub ok: bool,
    pub freed_bytes: u64,
    pub remaining_bytes: u64,
    pub message: String,
}

#[derive(Clone, Copy)]
enum Mode {
    /// Borra el contenido de las carpetas sin quitar el directorio raíz.
    Contents,
    /// Borra la carpeta completa (ej. perfil huérfano o Windows.old).
    RemoveDir,
    /// Solo archivos de caché de miniaturas/iconos en Explorer.
    ThumbCache,
    /// Papelera de reciclaje mediante PowerShell.
    RecycleBin,
    /// Descargas de Windows Update respetando el estado previo de wuauserv.
    WindowsUpdate,
}

struct Target {
    id: &'static str,
    title: &'static str,
    description: &'static str,
    paths: Vec<PathBuf>,
    mode: Mode,
    suggested: bool,
    caution: bool,
    only_if_exists: bool,
}

fn system_drive() -> PathBuf {
    let raw = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    PathBuf::from(format!("{}\\", raw.trim_end_matches('\\')))
}

fn windows_dir() -> PathBuf {
    std::env::var_os("SystemRoot").map_or_else(|| PathBuf::from(r"C:\Windows"), PathBuf::from)
}

fn local_appdata() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(PathBuf::from)
}

fn build_targets() -> Vec<Target> {
    let win = windows_dir();
    let drive = system_drive();
    let local = local_appdata();
    let user_temp = std::env::temp_dir();

    let mut targets = vec![
        Target {
            id: "user_temp",
            title: "Archivos temporales del usuario",
            description: "Temporales de instaladores y aplicaciones de tu cuenta. Los archivos en uso se omiten solos.",
            paths: vec![user_temp],
            mode: Mode::Contents,
            suggested: true,
            caution: false,
            only_if_exists: false,
        },
        Target {
            id: "win_temp",
            title: "Archivos temporales de Windows",
            description: "Temporales del sistema en Windows\\Temp. Seguro de vaciar.",
            paths: vec![win.join("Temp")],
            mode: Mode::Contents,
            suggested: true,
            caution: false,
            only_if_exists: false,
        },
        Target {
            id: "wu_download",
            title: "Descargas de Windows Update",
            description: "Paquetes de actualizaciones ya descargados. Respeta el estado actual de Windows Update.",
            paths: vec![win.join("SoftwareDistribution").join("Download")],
            mode: Mode::WindowsUpdate,
            suggested: true,
            caution: false,
            only_if_exists: false,
        },
        Target {
            id: "cbs_dism_logs",
            title: "Registros de mantenimiento (CBS y DISM)",
            description: "Archivos de registro generados por actualizaciones y comprobaciones de Windows.",
            paths: vec![win.join("Logs").join("CBS"), win.join("Logs").join("DISM")],
            mode: Mode::Contents,
            suggested: true,
            caution: false,
            only_if_exists: false,
        },
        Target {
            id: "crash_dumps",
            title: "Volcados de errores y fallos",
            description: "Informes de cierres inesperados de aplicaciones y minidumps de Windows.",
            paths: [
                local.as_ref().map(|d| d.join("CrashDumps")),
                Some(win.join("Minidump")),
            ]
            .into_iter()
            .flatten()
            .collect(),
            mode: Mode::Contents,
            suggested: true,
            caution: false,
            only_if_exists: false,
        },
    ];

    if let Some(ref local_dir) = local {
        targets.push(Target {
            id: "inet_cache",
            title: "Caché web interna de Windows (INetCache)",
            description: "Archivos temporales descargados por componentes internos de Windows.",
            paths: vec![local_dir.join("Microsoft").join("Windows").join("INetCache")],
            mode: Mode::Contents,
            suggested: true,
            caution: false,
            only_if_exists: false,
        });

        targets.push(Target {
            id: "thumb_cache",
            title: "Caché de miniaturas e iconos",
            description: "Miniaturas del Explorador (thumbcache e iconcache). Windows las regenera al navegar.",
            paths: vec![local_dir.join("Microsoft").join("Windows").join("Explorer")],
            mode: Mode::ThumbCache,
            suggested: false,
            caution: false,
            only_if_exists: false,
        });
    }

    targets.push(Target {
        id: "recycle_bin",
        title: "Papelera de reciclaje",
        description: "Vacía los archivos eliminados de la Papelera. No se pueden recuperar después.",
        paths: vec![drive.join("$Recycle.Bin")],
        mode: Mode::RecycleBin,
        suggested: false,
        caution: true,
        only_if_exists: false,
    });

    targets.push(Target {
        id: "windows_old",
        title: "Instalación anterior de Windows (Windows.old)",
        description: "Copia dejada tras actualizar Windows. Si la borras no podrás revertir a la versión anterior.",
        paths: vec![drive.join("Windows.old")],
        mode: Mode::RemoveDir,
        suggested: false,
        caution: true,
        only_if_exists: true,
    });

    if !edge::status().installed
        && let Some(profile) = edge::user_profile_dir()
    {
        targets.push(Target {
            id: "edge_orphan",
            title: "Perfil huérfano de Microsoft Edge",
            description: "Edge ya no está instalado, pero quedaron sus datos y caché de usuario. WebView2 no se toca.",
            paths: vec![profile],
            mode: Mode::RemoveDir,
            suggested: false,
            caution: true,
            only_if_exists: true,
        });
    }

    if !chromium::status().installed
        && let Some(ref local_dir) = local
    {
        targets.push(Target {
            id: "chromium_orphan",
            title: "Perfil huérfano de Ungoogled Chromium",
            description: "Chromium no está instalado, pero quedaron su caché y perfil en AppData.",
            paths: vec![local_dir.join("Chromium")],
            mode: Mode::RemoveDir,
            suggested: false,
            caution: true,
            only_if_exists: true,
        });
    }

    if !brave::status().installed
        && let Some(profile) = brave::user_profile_dir()
    {
        targets.push(Target {
            id: "brave_orphan",
            title: "Perfil huérfano de Brave",
            description: "Brave ya no está instalado, pero quedaron su caché y datos de usuario en AppData.",
            paths: vec![profile],
            mode: Mode::RemoveDir,
            suggested: false,
            caution: true,
            only_if_exists: true,
        });
    }

    targets
}

fn is_thumb_cache_file(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    let lower = name.to_ascii_lowercase();
    (lower.starts_with("thumbcache_") || lower.starts_with("iconcache_")) && lower.ends_with(".db")
}

/// Suma tamaño y archivos evitando bucles por enlaces simbólicos o junctions.
fn dir_stats(path: &Path) -> (u64, u64) {
    let Ok(meta) = fs::symlink_metadata(path) else {
        return (0, 0);
    };
    if meta.file_type().is_symlink() {
        return (0, 0);
    }
    if meta.is_file() {
        return (meta.len(), 1);
    }
    if !meta.is_dir() {
        return (0, 0);
    }

    let mut total_bytes = 0u64;
    let mut total_files = 0u64;
    let mut stack = vec![path.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else { continue };
        for entry in entries.flatten() {
            let entry_path = entry.path();
            let Ok(m) = fs::symlink_metadata(&entry_path) else { continue };
            if m.file_type().is_symlink() {
                continue;
            }
            if m.is_file() {
                total_bytes = total_bytes.saturating_add(m.len());
                total_files = total_files.saturating_add(1);
            } else if m.is_dir() {
                stack.push(entry_path);
            }
        }
    }
    (total_bytes, total_files)
}

fn thumb_stats(dir: &Path) -> (u64, u64) {
    let Ok(entries) = fs::read_dir(dir) else {
        return (0, 0);
    };
    let mut bytes = 0u64;
    let mut files = 0u64;
    for entry in entries.flatten() {
        let p = entry.path();
        if !is_thumb_cache_file(&p) {
            continue;
        }
        if let Ok(m) = fs::symlink_metadata(&p)
            && m.is_file()
        {
            bytes = bytes.saturating_add(m.len());
            files = files.saturating_add(1);
        }
    }
    (bytes, files)
}

fn measure_target(target: &Target) -> (u64, u64) {
    match target.mode {
        Mode::ThumbCache => target
            .paths
            .iter()
            .fold((0, 0), |(b, f), p| {
                let (pb, pf) = thumb_stats(p);
                (b.saturating_add(pb), f.saturating_add(pf))
            }),
        _ => target.paths.iter().fold((0, 0), |(b, f), p| {
            let (pb, pf) = dir_stats(p);
            (b.saturating_add(pb), f.saturating_add(pf))
        }),
    }
}

fn clear_dir_contents(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let p = entry.path();
        let Ok(m) = fs::symlink_metadata(&p) else { continue };
        if m.file_type().is_symlink() {
            continue;
        }
        if m.is_dir() {
            clear_dir_contents(&p);
            let _ = fs::remove_dir(&p);
        } else {
            let _ = fs::remove_file(&p);
        }
    }
}

fn clear_thumb_cache(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let p = entry.path();
        if is_thumb_cache_file(&p) {
            let _ = fs::remove_file(&p);
        }
    }
}

fn clean_windows_update(paths: &[PathBuf]) {
    // Respeta exactamente el estado previo de wuauserv y nunca cambia su tipo de inicio.
    let was_running = system::powershell("(Get-Service -Name wuauserv -ErrorAction SilentlyContinue).Status")
        .map(|s| s.trim().eq_ignore_ascii_case("Running"))
        .unwrap_or(false);
    if was_running {
        let _ = system::powershell("Stop-Service -Name wuauserv -Force -ErrorAction SilentlyContinue");
    }
    for p in paths {
        clear_dir_contents(p);
    }
    if was_running {
        let _ = system::powershell("Start-Service -Name wuauserv -ErrorAction SilentlyContinue");
    }
}

fn display_paths(paths: &[PathBuf]) -> String {
    paths
        .iter()
        .map(|p| p.display().to_string())
        .collect::<Vec<_>>()
        .join(" · ")
}

pub fn scan() -> Vec<CleanupItem> {
    let mut items = Vec::new();
    for target in build_targets() {
        let any_exists = target.paths.iter().any(|p| p.exists());
        if target.only_if_exists && !any_exists {
            continue;
        }
        let (size_bytes, file_count) = measure_target(&target);
        if target.only_if_exists && size_bytes == 0 {
            continue;
        }
        items.push(CleanupItem {
            id: target.id.into(),
            title: target.title.into(),
            description: target.description.into(),
            path: display_paths(&target.paths),
            size_bytes,
            file_count,
            suggested: target.suggested && size_bytes > 0,
            caution: target.caution,
        });
    }
    items.sort_by(|a, b| b.size_bytes.cmp(&a.size_bytes).then_with(|| a.title.cmp(&b.title)));
    items
}

pub fn clean(ids: &[String]) -> Vec<CleanupResult> {
    let targets = build_targets();
    let mut out = Vec::new();
    for id in ids {
        let Some(target) = targets.iter().find(|t| t.id == id) else {
            out.push(CleanupResult {
                id: id.clone(),
                ok: false,
                freed_bytes: 0,
                remaining_bytes: 0,
                message: "Elemento de limpieza desconocido.".into(),
            });
            continue;
        };

        let (before, _) = measure_target(target);
        let mut error_note: Option<String> = None;

        match target.mode {
            Mode::Contents => {
                for p in &target.paths {
                    clear_dir_contents(p);
                }
            }
            Mode::RemoveDir => {
                for p in &target.paths {
                    if p.exists() {
                        clear_dir_contents(p);
                        let _ = fs::remove_dir_all(p);
                    }
                }
            }
            Mode::ThumbCache => {
                for p in &target.paths {
                    clear_thumb_cache(p);
                }
            }
            Mode::RecycleBin => {
                if let Err(e) = system::powershell("Clear-RecycleBin -Force -ErrorAction SilentlyContinue") {
                    error_note = Some(e);
                }
            }
            Mode::WindowsUpdate => {
                clean_windows_update(&target.paths);
            }
        }

        let (after, _) = measure_target(target);
        let freed = before.saturating_sub(after);
        let ok = error_note.is_none();
        let message = if let Some(err) = error_note {
            err
        } else if before == 0 {
            "Ya estaba vacío.".into()
        } else if after == 0 {
            "Limpiado por completo.".into()
        } else if freed > 0 {
            "Limpiado parcialmente (quedan archivos en uso).".into()
        } else {
            "Los archivos están en uso y no se pudieron borrar.".into()
        };

        out.push(CleanupResult {
            id: id.clone(),
            ok,
            freed_bytes: freed,
            remaining_bytes: after,
            message,
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dir_stats_and_clear_contents_preserve_root() {
        let base = std::env::temp_dir().join(format!("ez_tune_cleanup_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let nested = base.join("sub");
        fs::create_dir_all(&nested).unwrap();
        fs::write(base.join("a.tmp"), vec![1u8; 1024]).unwrap();
        fs::write(nested.join("b.tmp"), vec![2u8; 2048]).unwrap();

        assert_eq!(dir_stats(&base), (3072, 2));
        clear_dir_contents(&base);
        assert!(base.is_dir());
        assert_eq!(dir_stats(&base), (0, 0));

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn thumb_cache_only_touches_cache_databases() {
        let base = std::env::temp_dir().join(format!("ez_tune_thumb_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        fs::write(base.join("thumbcache_256.db"), vec![0u8; 512]).unwrap();
        fs::write(base.join("iconcache_32.db"), vec![0u8; 256]).unwrap();
        fs::write(base.join("keep_me.dat"), vec![0u8; 128]).unwrap();

        assert_eq!(thumb_stats(&base), (768, 2));
        clear_thumb_cache(&base);
        assert_eq!(thumb_stats(&base), (0, 0));
        assert!(base.join("keep_me.dat").is_file());

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn never_includes_protected_eztune_or_shader_paths() {
        let targets = build_targets();
        for t in targets {
            for p in t.paths {
                let s = p.to_string_lossy().to_ascii_lowercase();
                assert!(!s.contains("ez-tune"));
                assert!(!s.contains("eztune"));
                assert!(!s.contains("webview"));
                assert!(!s.contains("prefetch"));
                assert!(!s.contains("dxcache"));
                assert!(!s.contains("d3dscache"));
            }
        }
    }
}
