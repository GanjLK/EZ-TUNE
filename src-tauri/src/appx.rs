use serde::Deserialize;

use crate::system;

const SUGERIDAS: &[&str] = &[
    "Microsoft.BingNews",
    "Microsoft.BingWeather",
    "Microsoft.BingSearch",
    "Clipchamp.Clipchamp",
    "Microsoft.GamingApp",
    "Microsoft.XboxApp",
    "Microsoft.XboxGamingOverlay",
    "Microsoft.XboxGameOverlay",
    "Microsoft.XboxSpeechToTextOverlay",
    "Microsoft.Xbox.TCUI",
    "Microsoft.GetHelp",
    "Microsoft.Getstarted",
    "Microsoft.MicrosoftSolitaireCollection",
    "Microsoft.People",
    "Microsoft.PowerAutomateDesktop",
    "Microsoft.Todos",
    "Microsoft.WindowsFeedbackHub",
    "Microsoft.ZuneMusic",
    "Microsoft.ZuneVideo",
    "Microsoft.YourPhone",
    "Microsoft.MicrosoftOfficeHub",
    "Microsoft.549981C3F5F10",
    "MicrosoftTeams",
    "MSTeams",
    "Microsoft.OutlookForWindows",
    "Microsoft.Copilot",
    "Microsoft.Windows.DevHome",
    "MicrosoftCorporationII.QuickAssist",
];

#[derive(Deserialize)]
struct Package {
    #[serde(rename = "Name")]
    name: String,
    #[serde(rename = "PackageFullName")]
    full_name: String,
}

pub struct App {
    pub name: String,
    pub full_name: String,
    pub suggested: bool,
}

pub fn list() -> Result<Vec<App>, String> {
    let json = system::powershell(
        "ConvertTo-Json -Compress -InputObject @(Get-AppxPackage | \
         Where-Object { -not $_.IsFramework -and -not $_.NonRemovable -and $_.SignatureKind -eq 'Store' } | \
         Select-Object Name, PackageFullName)",
    )?;
    if json.is_empty() || json == "null" {
        return Ok(Vec::new());
    }
    let packages: Vec<Package> = serde_json::from_str(&json).map_err(|e| e.to_string())?;
    Ok(packages
        .into_iter()
        .map(|p| App {
            suggested: is_suggested(&p.name),
            name: p.name,
            full_name: p.full_name,
        })
        .collect())
}

pub fn remove(full_name: &str) -> Result<String, String> {
    let script = format!("Remove-AppxPackage -Package '{}'", quote(full_name));
    system::powershell(&script).map(|_| "Quitada".to_string())
}

fn is_suggested(name: &str) -> bool {
    SUGERIDAS.iter().any(|p| name.starts_with(p))
}

fn quote(s: &str) -> String {
    s.replace('\'', "''")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suggested_by_prefix() {
        assert!(is_suggested("Microsoft.BingNews"));
        assert!(is_suggested("MSTeams"));
        assert!(is_suggested("Microsoft.XboxGamingOverlay_8wekyb3d8bbwe"));
        assert!(!is_suggested("Microsoft.WindowsCalculator"));
        assert!(!is_suggested("Microsoft.Bing"));
    }

    #[test]
    fn quote_doubles_single_quotes() {
        assert_eq!(
            quote("Microsoft.App_1.0.0.0_x64__8wekyb3d8bbwe"),
            "Microsoft.App_1.0.0.0_x64__8wekyb3d8bbwe"
        );
        assert_eq!(quote("a'b'c"), "a''b''c");
    }
}
