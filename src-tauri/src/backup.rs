use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::system::{self, Setting};

#[derive(Serialize, Deserialize)]
pub struct Backup {
    pub created: String,
    pub settings: Vec<Setting>,
}

pub fn dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA").map_or_else(std::env::temp_dir, PathBuf::from);
    base.join("EZ-Tune").join("respaldos")
}

/// Se guarda antes de tocar nada: si falla, no se aplica ningún cambio.
pub fn save(settings: Vec<Setting>) -> Result<PathBuf, String> {
    let created = system::local_timestamp();
    let path = dir().join(format!("respaldo-{created}.json"));
    std::fs::create_dir_all(dir()).map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(&Backup { created, settings }).map_err(|e| e.to_string())?;
    std::fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(path)
}

pub fn load(path: &Path) -> Result<Backup, String> {
    let text = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&text).map_err(|e| format!("{}: {e}", path.display()))
}

/// Más reciente primero; el nombre lleva la fecha, así que ordenar por nombre basta.
pub fn list() -> Vec<PathBuf> {
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir())
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    files.sort_by(|a, b| b.cmp(a));
    files
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::Hive;

    #[test]
    fn roundtrip_keeps_missing_values() {
        let settings = vec![
            Setting::Service { name: "Fax".into(), start: 3 },
            Setting::Task { path: r"\A\B".into(), enabled: true },
            Setting::Reg { hive: Hive::Hkcu, path: "X".into(), name: "Y".into(), value: None },
            Setting::RegStr {
                hive: Hive::Hkcu,
                path: "Z".into(),
                name: "MouseSpeed".into(),
                value: Some("0".into()),
            },
        ];
        let json = serde_json::to_string(&Backup { created: "t".into(), settings: settings.clone() }).unwrap();
        let back: Backup = serde_json::from_str(&json).unwrap();
        assert_eq!(back.settings, settings);
    }
}
