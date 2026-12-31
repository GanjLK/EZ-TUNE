use std::path::{Path, PathBuf};

use crate::backup;
use crate::catalog::DISABLED;
use crate::system::{self, Hive, Setting};

#[cfg(test)]
const EDGE_STABLE_GUID: &str = "{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}";
#[cfg(test)]
const WEBVIEW2_GUID: &str = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";

const EDGE_SERVICES: &[&str] = &[
    "edgeupdate",
    "edgeupdatem",
    "MicrosoftEdgeElevationService",
];

const UNINSTALL_KEY: &str =
    r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Microsoft Edge";
const EDGE_UPDATE_DEV_KEY: &str = r"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdateDev";
const EDGE_UPDATE_KEY: &str = r"SOFTWARE\Microsoft\EdgeUpdate";
const EDGE_UPDATE_WOW_KEY: &str = r"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate";
const EDGE_UPDATE_POLICY_KEY: &str = r"SOFTWARE\Policies\Microsoft\EdgeUpdate";
const INSTALL_BLOCK_VALUE: &str = "Install{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}";

pub struct Status {
    pub installed: bool,
    pub version: Option<String>,
    pub blocked: bool,
}

fn edge_app_dirs() -> Vec<PathBuf> {
    ["ProgramFiles(x86)", "ProgramFiles"]
        .into_iter()
        .filter_map(std::env::var_os)
        .map(|base| PathBuf::from(base).join("Microsoft").join("Edge").join("Application"))
        .collect()
}

pub(crate) fn parse_version(name: &str) -> Option<Vec<u32>> {
    let parts: Vec<u32> = name.split('.').map(|p| p.parse::<u32>().ok()).collect::<Option<_>>()?;
    (parts.len() >= 2).then_some(parts)
}

fn find_setup_in(app_dir: &Path) -> Option<(String, PathBuf)> {
    let entries = std::fs::read_dir(app_dir).ok()?;
    let mut best: Option<(Vec<u32>, String, PathBuf)> = None;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(ver) = parse_version(&name) else { continue };
        let setup = path.join("Installer").join("setup.exe");
        if !setup.is_file() {
            continue;
        }
        if best.as_ref().is_none_or(|(b, _, _)| ver > *b) {
            best = Some((ver, name, setup));
        }
    }
    best.map(|(_, name, setup)| (name, setup))
}

fn locate_edge() -> (bool, Option<(String, PathBuf)>) {
    let mut msedge_exists = false;
    let mut setup = None;
    for dir in edge_app_dirs() {
        if dir.join("msedge.exe").is_file() {
            msedge_exists = true;
        }
        if setup.is_none() {
            setup = find_setup_in(&dir);
        }
    }
    (msedge_exists, setup)
}

pub fn status() -> Status {
    let (msedge_exists, setup) = locate_edge();
    let installed = msedge_exists || setup.is_some();
    let version = setup.map(|(v, _)| v);
    let blocked = system::read_reg(Hive::Hklm, EDGE_UPDATE_KEY, "DoNotUpdateToEdgeWithChromium")
        == Some(1)
        && system::read_reg(Hive::Hklm, EDGE_UPDATE_POLICY_KEY, INSTALL_BLOCK_VALUE) == Some(0);
    Status { installed, version, blocked }
}

fn quote(s: &str) -> String {
    s.replace('\'', "''")
}

pub fn user_profile_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|base| PathBuf::from(base).join("Microsoft").join("Edge"))
}

/// Elimina Microsoft Edge y bloquea su reinstalación conservando WebView2 intacto.
/// Si `remove_profile` es true, también borra `%LOCALAPPDATA%\Microsoft\Edge`.
pub fn remove(remove_profile: bool) -> Result<Vec<String>, String> {
    let block_regs: [(&str, &str, u32); 3] = [
        (EDGE_UPDATE_KEY, "DoNotUpdateToEdgeWithChromium", 1),
        (EDGE_UPDATE_WOW_KEY, "DoNotUpdateToEdgeWithChromium", 1),
        (EDGE_UPDATE_POLICY_KEY, INSTALL_BLOCK_VALUE, 0),
    ];

    // Se guarda respaldo previo de los ajustes reversibles antes de tocar el sistema.
    let mut before = Vec::new();
    for &name in EDGE_SERVICES {
        if let Some(start) = system::service_start(name) {
            before.push(Setting::Service { name: name.into(), start });
        }
    }
    for &(path, name, _) in &block_regs {
        if let Some(val) = system::read_policy(Hive::Hklm, path, name) {
            before.push(Setting::Reg {
                hive: Hive::Hklm,
                path: path.into(),
                name: name.into(),
                value: val,
            });
        }
    }

    let backup_path = backup::save(before)?;
    let mut log = vec![format!("Respaldo guardado en {}", backup_path.display())];

    // Solo cierra el navegador; nunca msedgewebview2.
    let _ = system::powershell("Stop-Process -Name msedge -Force -ErrorAction SilentlyContinue");

    let _ = system::apply(&Setting::Reg {
        hive: Hive::Hklm,
        path: UNINSTALL_KEY.into(),
        name: "NoRemove".into(),
        value: None,
    });
    if let Err(e) = system::apply(&Setting::Reg {
        hive: Hive::Hklm,
        path: EDGE_UPDATE_DEV_KEY.into(),
        name: "AllowUninstall".into(),
        value: Some(1),
    }) {
        log.push(format!("Aviso al habilitar AllowUninstall: {e}"));
    }

    if let (_, Some((ver, setup))) = locate_edge() {
        let cmd = format!(
            "& '{}' --uninstall --system-level --verbose-logging --force-uninstall | Out-Null; $LASTEXITCODE",
            quote(&setup.to_string_lossy())
        );
        match system::powershell(&cmd) {
            Ok(code) => log.push(format!("Desinstalador de Edge {ver} ejecutado (código {code}).")),
            Err(e) => log.push(format!("Desinstalador de Edge {ver}: {e}")),
        }
    }

    let appx_cmd = "Get-AppxPackage -AllUsers -Name 'Microsoft.MicrosoftEdge.Stable' -ErrorAction SilentlyContinue | \
        Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue; \
        Get-AppxPackage -Name 'Microsoft.MicrosoftEdge.Stable' -ErrorAction SilentlyContinue | \
        Remove-AppxPackage -ErrorAction SilentlyContinue";
    if let Err(e) = system::powershell(appx_cmd) {
        log.push(format!("Paquete Appx de Edge: {e}"));
    }

    for &name in EDGE_SERVICES {
        if system::service_start(name).is_some() {
            match system::apply(&Setting::Service { name: name.into(), start: DISABLED }) {
                Ok(_) => log.push(format!("Servicio {name} deshabilitado.")),
                Err(e) => log.push(format!("Servicio {name}: {e}")),
            }
        }
    }

    let task_cmd = "Get-ScheduledTask -TaskName 'MicrosoftEdgeUpdateTaskMachine*' -ErrorAction SilentlyContinue | \
        Disable-ScheduledTask -ErrorAction SilentlyContinue | Out-Null";
    if let Err(e) = system::powershell(task_cmd) {
        log.push(format!("Tareas de EdgeUpdate: {e}"));
    }

    // Limpia solo carpetas y accesos directos de Edge; EdgeWebView y EdgeCore no se tocan.
    let cleanup_cmd = r"
        foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
            if ($base) {
                $p = Join-Path $base 'Microsoft\Edge'
                if (Test-Path $p) { Remove-Item -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue }
            }
        }
        $links = @(
            (Join-Path $env:PUBLIC 'Desktop\Microsoft Edge.lnk'),
            (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Microsoft Edge.lnk'),
            (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Microsoft Edge.lnk')
        )
        foreach ($l in $links) {
            if ($l -and (Test-Path $l)) { Remove-Item -LiteralPath $l -Force -ErrorAction SilentlyContinue }
        }
    ";
    let _ = system::powershell(cleanup_cmd);

    for (path, name, target) in block_regs {
        match system::apply(&Setting::Reg {
            hive: Hive::Hklm,
            path: path.into(),
            name: name.into(),
            value: Some(target),
        }) {
            Ok(_) => log.push(format!("Bloqueo aplicado: {name} = {target}.")),
            Err(e) => log.push(format!("Error al bloquear {name}: {e}")),
        }
    }

    if remove_profile {
        if let Some(profile) = user_profile_dir() {
            if profile.exists() {
                match std::fs::remove_dir_all(&profile) {
                    Ok(()) => log.push(format!(
                        "Perfil y caché de Edge eliminados ({}).",
                        profile.display()
                    )),
                    Err(e) => log.push(format!(
                        "No se pudo borrar por completo el perfil de Edge ({}): {e}",
                        profile.display()
                    )),
                }
            }
        }
    }

    let after = status();
    if !after.installed && after.blocked {
        log.push("Microsoft Edge eliminado y reinstalación bloqueada. WebView2 sigue intacto.".into());
    } else if after.installed {
        log.push("Quedaron archivos bloqueados de Edge; reinicia el equipo para completar la limpieza. WebView2 sigue intacto.".into());
    } else {
        log.push("Microsoft Edge no está presente; WebView2 sigue intacto.".into());
    }

    Ok(log)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_version_parses_numeric_segments_only() {
        assert_eq!(parse_version("131.0.2903.86"), Some(vec![131, 0, 2903, 86]));
        assert_eq!(parse_version("1.0"), Some(vec![1, 0]));
        assert_eq!(parse_version("131"), None);
        assert_eq!(parse_version("Temp"), None);
        assert_eq!(parse_version("131.0.beta"), None);
    }

    #[test]
    fn find_setup_in_picks_highest_version() {
        let base = std::env::temp_dir().join(format!("debloat_edge_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let low = base.join("129.0.10.1").join("Installer");
        let high = base.join("131.0.2903.86").join("Installer");
        let bogus = base.join("999.0.0.0");
        std::fs::create_dir_all(&low).unwrap();
        std::fs::create_dir_all(&high).unwrap();
        std::fs::create_dir_all(&bogus).unwrap();
        std::fs::write(low.join("setup.exe"), b"").unwrap();
        std::fs::write(high.join("setup.exe"), b"").unwrap();

        let found = find_setup_in(&base).unwrap();
        assert_eq!(found.0, "131.0.2903.86");
        assert_eq!(found.1, high.join("setup.exe"));

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn never_targets_webview2_guid() {
        assert_ne!(EDGE_STABLE_GUID, WEBVIEW2_GUID);
        assert!(INSTALL_BLOCK_VALUE.contains(EDGE_STABLE_GUID));
        assert!(!INSTALL_BLOCK_VALUE.contains(WEBVIEW2_GUID));
    }

    #[test]
    fn user_profile_dir_never_targets_webview() {
        if let Some(dir) = user_profile_dir() {
            let text = dir.to_string_lossy().to_ascii_lowercase();
            assert!(text.ends_with(r"microsoft\edge"));
            assert!(!text.contains("webview"));
            assert!(!text.contains("edgecore"));
        }
    }
}
