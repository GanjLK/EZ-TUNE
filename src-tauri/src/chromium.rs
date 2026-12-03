use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::edge::parse_version;
use crate::system;

const WINGET_ID: &str = "eloston.ungoogled-chromium";
const RELEASES_API: &str =
    "https://api.github.com/repos/ungoogled-software/ungoogled-chromium-windows/releases/latest";
const TRUSTED_RELEASE_PREFIX: &str =
    "https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/";
const INSTALL_TIMEOUT: Duration = Duration::from_secs(300);

pub struct Status {
    pub installed: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

fn candidate_app_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    for var in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        if let Some(base) = std::env::var_os(var) {
            dirs.push(PathBuf::from(base).join("Chromium").join("Application"));
        }
    }
    dirs
}

fn find_version_in(app_dir: &Path) -> Option<String> {
    let entries = std::fs::read_dir(app_dir).ok()?;
    let mut best: Option<(Vec<u32>, String)> = None;
    for entry in entries.flatten() {
        if !entry.path().is_dir() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(ver) = parse_version(&name) else { continue };
        if best.as_ref().is_none_or(|(b, _)| ver > *b) {
            best = Some((ver, name));
        }
    }
    best.map(|(_, name)| name)
}

fn find_chromium_in(app_dirs: &[PathBuf]) -> Option<(Option<String>, PathBuf)> {
    for dir in app_dirs {
        let exe = dir.join("chrome.exe");
        if exe.is_file() {
            return Some((find_version_in(dir), exe));
        }
    }
    None
}

fn find_winget_portable() -> Option<(Option<String>, PathBuf)> {
    let local = std::env::var_os("LOCALAPPDATA")?;
    let packages = PathBuf::from(local).join("Microsoft").join("WinGet").join("Packages");
    let entries = std::fs::read_dir(packages).ok()?;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if !name.starts_with(WINGET_ID) {
            continue;
        }
        let pkg = entry.path();
        if !pkg.is_dir() {
            continue;
        }
        let direct = pkg.join("chrome.exe");
        if direct.is_file() {
            return Some((find_version_in(&pkg), direct));
        }
        if let Ok(sub) = std::fs::read_dir(&pkg) {
            for child in sub.flatten() {
                let path = child.path();
                if path.is_dir() && path.join("chrome.exe").is_file() {
                    return Some((find_version_in(&path), path.join("chrome.exe")));
                }
            }
        }
    }
    None
}

pub fn status() -> Status {
    if let Some((version, exe)) = find_chromium_in(&candidate_app_dirs()).or_else(find_winget_portable) {
        Status {
            installed: true,
            version,
            path: Some(exe.display().to_string()),
        }
    } else {
        Status { installed: false, version: None, path: None }
    }
}

fn is_trusted_release_url(url: &str) -> bool {
    url.starts_with(TRUSTED_RELEASE_PREFIX) && url.ends_with(".exe")
}

fn quote(s: &str) -> String {
    s.replace('\'', "''")
}

fn try_winget(already_installed: bool, log: &mut Vec<String>) -> bool {
    let has_winget = system::powershell("if (Get-Command winget -ErrorAction SilentlyContinue) { 'ok' }")
        .is_ok_and(|out| out.trim() == "ok");
    if !has_winget {
        log.push("winget no está disponible; se usará el instalador oficial de GitHub Releases.".into());
        return false;
    }

    let action = if already_installed { "upgrade" } else { "install" };
    let script = format!(
        "& winget {action} --id {WINGET_ID} -e --source winget --accept-package-agreements --accept-source-agreements --silent; \
         \"EXIT:$LASTEXITCODE\""
    );
    match system::powershell_within(&script, INSTALL_TIMEOUT) {
        Ok(out) => {
            let code = out
                .lines()
                .rev()
                .find_map(|l| l.strip_prefix("EXIT:"))
                .and_then(|c| c.trim().parse::<i64>().ok())
                .unwrap_or(-1);
            // 0 = instalado/actualizado; -1978335189 (0x8A15002B) = sin actualización disponible.
            if (code == 0 || code == -1978335189) && status().installed {
                log.push(if code == -1978335189 {
                    "winget: Ungoogled Chromium ya está en la última versión.".into()
                } else {
                    "winget: Ungoogled Chromium instalado correctamente.".into()
                });
                return true;
            }
            log.push(format!("winget terminó con código {code}; se intentará desde GitHub Releases."));
            false
        }
        Err(e) => {
            log.push(format!("winget falló ({e}); se intentará desde GitHub Releases."));
            false
        }
    }
}

fn install_from_github(log: &mut Vec<String>) -> Result<(), String> {
    let arch_suffix = if cfg!(target_arch = "x86") { "installer_x86.exe" } else { "installer_x64.exe" };
    let query = format!(
        "$rel = Invoke-RestMethod -Uri '{RELEASES_API}' -Headers @{{ 'User-Agent' = 'debloat-rs' }}; \
         $asset = $rel.assets | Where-Object {{ $_.name -like '*{arch_suffix}' }} | Select-Object -First 1; \
         if (-not $asset) {{ throw 'No se encontró instalador oficial para esta arquitectura.' }}; \
         \"$($rel.tag_name)|$($asset.browser_download_url)\""
    );
    let info = system::powershell(&query)?;
    let (tag, url) = info
        .trim()
        .split_once('|')
        .ok_or_else(|| "Respuesta inesperada al consultar GitHub Releases.".to_string())?;
    let url = url.trim();
    if !is_trusted_release_url(url) {
        return Err("La URL de descarga devuelta no coincide con el repositorio oficial.".into());
    }

    log.push(format!("Descargando Ungoogled Chromium {tag} desde GitHub Releases…"));
    let run_script = format!(
        "$tmp = Join-Path $env:TEMP 'debloat-ungoogled-chromium-installer.exe'; \
         try {{ \
           Invoke-WebRequest -Uri '{}' -OutFile $tmp -Headers @{{ 'User-Agent' = 'debloat-rs' }}; \
           $p = Start-Process -FilePath $tmp -ArgumentList '--system-level' -Wait -PassThru; \
           \"EXIT:$($p.ExitCode)\" \
         }} finally {{ \
           if (Test-Path $tmp) {{ Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }} \
         }}",
        quote(url)
    );
    let out = system::powershell_within(&run_script, INSTALL_TIMEOUT)?;
    let code = out
        .lines()
        .rev()
        .find_map(|l| l.strip_prefix("EXIT:"))
        .and_then(|c| c.trim().parse::<i64>().ok())
        .unwrap_or(-1);
    if code != 0 {
        return Err(format!("El instalador devolvió el código {code}."));
    }
    log.push(format!("Instalador {tag} completado."));
    Ok(())
}

/// Descarga e instala Ungoogled Chromium vía winget o GitHub Releases oficial.
pub fn install() -> Result<Vec<String>, String> {
    let mut log = Vec::new();
    let already = status().installed;

    if !try_winget(already, &mut log) {
        install_from_github(&mut log)?;
    }

    let after = status();
    if after.installed {
        let ver = after.version.as_deref().unwrap_or("instalada");
        log.push(format!("Ungoogled Chromium listo ({ver})."));
        Ok(log)
    } else {
        Err("Terminó la instalación pero no se encontró chrome.exe de Ungoogled Chromium.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_trusted_release_url_accepts_only_official_https_exe() {
        assert!(is_trusted_release_url(
            "https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/131.0.6778.108-1.1/ungoogled-chromium_131.0.6778.108-1.1_installer_x64.exe"
        ));
        assert!(!is_trusted_release_url(
            "http://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/v1/a.exe"
        ));
        assert!(!is_trusted_release_url(
            "https://evil.example.com/ungoogled-chromium_installer_x64.exe"
        ));
        assert!(!is_trusted_release_url(
            "https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/v1/a.zip"
        ));
    }

    #[test]
    fn find_chromium_in_detects_exe_and_highest_version() {
        let base = std::env::temp_dir().join(format!("debloat_chromium_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let app = base.join("Application");
        std::fs::create_dir_all(app.join("130.0.6723.58")).unwrap();
        std::fs::create_dir_all(app.join("131.0.6778.108")).unwrap();
        std::fs::write(app.join("chrome.exe"), b"").unwrap();

        let missing = base.join("Missing");
        let (ver, exe) = find_chromium_in(&[missing, app.clone()]).unwrap();
        assert_eq!(ver.as_deref(), Some("131.0.6778.108"));
        assert_eq!(exe, app.join("chrome.exe"));

        let _ = std::fs::remove_dir_all(&base);
    }
}
