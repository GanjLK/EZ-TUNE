use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::backup;
use crate::edge::parse_version;
use crate::system::{self, Hive, Setting};

const WINGET_ID: &str = "Brave.Brave";
const RELEASES_API: &str = "https://api.github.com/repos/brave/brave-browser/releases/latest";
const TRUSTED_RELEASE_PREFIX: &str = "https://github.com/brave/brave-browser/releases/download/";
const INSTALL_TIMEOUT: Duration = Duration::from_secs(300);

const BRAVE_POLICY_KEY: &str = r"SOFTWARE\Policies\BraveSoftware\Brave";
const BRAVE_DEBLOAT_POLICIES: &[(&str, u32)] = &[
    ("BraveRewardsDisabled", 1),
    ("BraveWalletDisabled", 1),
    ("BraveVPNDisabled", 1),
    ("BraveAIChatEnabled", 0),
];

pub struct Status {
    pub installed: bool,
    pub version: Option<String>,
    pub path: Option<String>,
    pub debloated: bool,
}

fn candidate_app_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    for var in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        if let Some(base) = std::env::var_os(var) {
            dirs.push(
                PathBuf::from(base)
                    .join("BraveSoftware")
                    .join("Brave-Browser")
                    .join("Application"),
            );
        }
    }
    dirs
}

pub fn user_profile_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA")
        .map(|base| PathBuf::from(base).join("BraveSoftware").join("Brave-Browser"))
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

fn find_brave_in(app_dirs: &[PathBuf]) -> Option<(Option<String>, PathBuf)> {
    for dir in app_dirs {
        let exe = dir.join("brave.exe");
        if exe.is_file() {
            return Some((find_version_in(dir), exe));
        }
    }
    None
}

fn is_debloated() -> bool {
    BRAVE_DEBLOAT_POLICIES
        .iter()
        .all(|&(name, target)| system::read_reg(Hive::Hklm, BRAVE_POLICY_KEY, name) == Some(target))
}

pub fn status() -> Status {
    let debloated = is_debloated();
    if let Some((version, exe)) = find_brave_in(&candidate_app_dirs()) {
        Status {
            installed: true,
            version,
            path: Some(exe.display().to_string()),
            debloated,
        }
    } else {
        Status { installed: false, version: None, path: None, debloated }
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
                    "winget: Brave ya está en la última versión.".into()
                } else {
                    "winget: Brave instalado correctamente.".into()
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
    let asset_name = if cfg!(target_arch = "aarch64") {
        "BraveBrowserStandaloneSilentSetupArm64.exe"
    } else if cfg!(target_arch = "x86") {
        "BraveBrowserStandaloneSilentSetup32.exe"
    } else {
        "BraveBrowserStandaloneSilentSetup.exe"
    };
    let query = format!(
        "$rel = Invoke-RestMethod -Uri '{RELEASES_API}' -Headers @{{ 'User-Agent' = 'ez-tune' }}; \
         $asset = $rel.assets | Where-Object {{ $_.name -eq '{asset_name}' }} | Select-Object -First 1; \
         if (-not $asset) {{ throw 'No se encontró el instalador oficial de Brave para esta arquitectura.' }}; \
         \"$($rel.tag_name)|$($asset.browser_download_url)\""
    );
    let info = system::powershell(&query)?;
    let (tag, url) = info
        .trim()
        .split_once('|')
        .ok_or_else(|| "Respuesta inesperada al consultar GitHub Releases de Brave.".to_string())?;
    let url = url.trim();
    if !is_trusted_release_url(url) {
        return Err("La URL de descarga devuelta no coincide con el repositorio oficial de Brave.".into());
    }

    log.push(format!("Descargando Brave {tag} desde GitHub Releases…"));
    let run_script = format!(
        "$tmp = Join-Path $env:TEMP 'ez-tune-brave-installer.exe'; \
         try {{ \
           Invoke-WebRequest -Uri '{}' -OutFile $tmp -Headers @{{ 'User-Agent' = 'ez-tune' }}; \
           $p = Start-Process -FilePath $tmp -Wait -PassThru; \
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
        return Err(format!("El instalador de Brave devolvió el código {code}."));
    }
    log.push(format!("Instalador de Brave {tag} completado."));
    Ok(())
}

fn apply_debloat(log: &mut Vec<String>) -> Result<(), String> {
    let mut before = Vec::new();
    let mut pending = Vec::new();
    for &(name, target) in BRAVE_DEBLOAT_POLICIES {
        if let Some(current) = system::read_policy(Hive::Hklm, BRAVE_POLICY_KEY, name)
            && current != Some(target)
        {
            before.push(Setting::Reg {
                hive: Hive::Hklm,
                path: BRAVE_POLICY_KEY.into(),
                name: name.into(),
                value: current,
            });
            pending.push((name, target));
        }
    }

    if pending.is_empty() {
        log.push("Debloat de Brave ya estaba aplicado.".into());
        return Ok(());
    }

    let backup_path = backup::save(before)?;
    log.push(format!("Respaldo de políticas de Brave guardado en {}", backup_path.display()));
    for (name, target) in pending {
        match system::apply(&Setting::Reg {
            hive: Hive::Hklm,
            path: BRAVE_POLICY_KEY.into(),
            name: name.into(),
            value: Some(target),
        }) {
            Ok(_) => log.push(format!("Política aplicada: {name} = {target}.")),
            Err(e) => log.push(format!("Error al aplicar {name}: {e}")),
        }
    }
    Ok(())
}

/// Descarga e instala (o actualiza) Brave vía winget o GitHub Releases oficial.
/// Si `debloat` es true, desactiva Rewards, Wallet, VPN y Leo AI con respaldo previo.
pub fn install(debloat: bool) -> Result<Vec<String>, String> {
    let mut log = Vec::new();
    let already = status().installed;

    if !try_winget(already, &mut log) {
        install_from_github(&mut log)?;
    }

    let after = status();
    if !after.installed {
        return Err("Terminó la instalación pero no se encontró brave.exe.".into());
    }

    if debloat {
        apply_debloat(&mut log)?;
    }

    let ver = after.version.as_deref().unwrap_or("instalada");
    log.push(format!("Brave listo ({ver})."));
    Ok(log)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_trusted_release_url_accepts_only_official_brave_https_exe() {
        assert!(is_trusted_release_url(
            "https://github.com/brave/brave-browser/releases/download/v1.101.68/BraveBrowserStandaloneSilentSetup.exe"
        ));
        assert!(!is_trusted_release_url(
            "http://github.com/brave/brave-browser/releases/download/v1/BraveBrowserStandaloneSilentSetup.exe"
        ));
        assert!(!is_trusted_release_url(
            "https://evil.example.com/BraveBrowserStandaloneSilentSetup.exe"
        ));
        assert!(!is_trusted_release_url(
            "https://github.com/brave/brave-browser/releases/download/v1/a.zip"
        ));
    }

    #[test]
    fn find_brave_in_detects_exe_and_highest_version() {
        let base = std::env::temp_dir().join(format!("ez_tune_brave_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let app = base.join("Application");
        std::fs::create_dir_all(app.join("131.1.73.89")).unwrap();
        std::fs::create_dir_all(app.join("132.1.74.50")).unwrap();
        std::fs::write(app.join("brave.exe"), b"").unwrap();

        let missing = base.join("Missing");
        let (ver, exe) = find_brave_in(&[missing, app.clone()]).unwrap();
        assert_eq!(ver.as_deref(), Some("132.1.74.50"));
        assert_eq!(exe, app.join("brave.exe"));

        let _ = std::fs::remove_dir_all(&base);
    }
}
