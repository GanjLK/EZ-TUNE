use std::collections::HashMap;
use std::sync::mpsc::{Receiver, channel};

use eframe::egui::{self, RichText};
use serde::Deserialize;

use crate::system;
use crate::theme;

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
    n: String,
    #[serde(rename = "PackageFullName")]
    f: String,
}

struct Row {
    name: String,
    full: String,
    suggested: bool,
    selected: bool,
}

enum Msg {
    Listed(Result<Vec<Package>, String>),
    Removed(Vec<(String, Result<String, String>)>),
}

#[derive(Default)]
pub struct AppsTab {
    rows: Vec<Row>,
    statuses: HashMap<String, Result<String, String>>,
    filter: String,
    loaded: bool,
    error: Option<String>,
    confirm: bool,
    busy: Option<Receiver<Msg>>,
}

impl AppsTab {
    pub fn selected_count(&self) -> usize {
        self.rows.iter().filter(|r| r.selected).count()
    }

    pub fn ui(&mut self, ui: &mut egui::Ui) {
        self.poll(ui.ctx());
        if !self.loaded {
            self.load(ui.ctx());
        }

        let idle = self.busy.is_none();
        let total = self.rows.len();
        let selected = self.selected_count();
        theme::header(ui, "Apps", "Apps preinstaladas de la Microsoft Store.", &format!("{selected} seleccionadas · {total} en total"));

        ui.horizontal(|ui| {
            if ui
                .add_enabled(idle, egui::Button::new("Sugeridas"))
                .clicked()
            {
                for row in &mut self.rows {
                    row.selected = row.suggested;
                }
            }
            if ui.add_enabled(idle, egui::Button::new("Nada")).clicked() {
                for row in &mut self.rows {
                    row.selected = false;
                }
            }
            if ui
                .add_enabled(idle, egui::Button::new("Actualizar lista"))
                .clicked()
            {
                self.statuses.clear();
                self.load(ui.ctx());
            }
            if ui
                .add_enabled(idle && selected > 0, egui::Button::new(format!("Quitar {selected} apps")))
                .clicked()
            {
                self.confirm = true;
            }
            ui.add(
                egui::TextEdit::singleline(&mut self.filter)
                    .hint_text("Buscar…")
                    .desired_width(180.0),
            );
        });
        ui.label(
            RichText::new("Las apps quitadas se reinstalan desde la Microsoft Store.")
                .small()
                .color(theme::TEXT_DIM),
        );
        if let Some(e) = &self.error {
            ui.label(RichText::new(e).color(theme::ERROR));
        }
        ui.add_space(4.0);

        if self.busy.is_some() {
            ui.horizontal(|ui| {
                ui.spinner();
                ui.label(RichText::new("Leyendo apps instaladas…").color(theme::TEXT_DIM));
            });
        } else if self.rows.is_empty() {
            ui.label(RichText::new("No hay apps para mostrar.").color(theme::TEXT_DIM));
        }

        let filter = self.filter.to_lowercase();
        egui::ScrollArea::vertical()
            .auto_shrink(false)
            .show(ui, |ui| {
                egui::Grid::new("apps")
                    .num_columns(3)
                    .spacing(egui::vec2(18.0, 8.0))
                    .show(ui, |ui| {
                        for h in ["", "Nombre", "Resultado"] {
                            ui.label(RichText::new(h).small().color(theme::TEXT_DIM));
                        }
                        ui.end_row();
                        let rows = self
                            .rows
                            .iter_mut()
                            .filter(|r| r.name.to_lowercase().contains(&filter));
                        for row in rows {
                            ui.add_enabled(idle, egui::Checkbox::without_text(&mut row.selected));
                            ui.horizontal(|ui| {
                                ui.label(RichText::new(&row.name).strong());
                                if row.suggested {
                                    theme::badge(ui, "sugerida", theme::TEXT_DIM, theme::RAISED);
                                }
                            });
                            match self.statuses.get(&row.full) {
                                Some(Ok(s)) => {
                                    ui.label(RichText::new(s).color(theme::OK))
                                }
                                Some(Err(e)) => ui.label(
                                    RichText::new(format!("Error: {e}"))
                                        .color(theme::ERROR),
                                ),
                                None => ui.label(""),
                            };
                            ui.end_row();
                        }
                    });
            });

        if self.confirm {
            let n = self.rows.iter().filter(|r| r.selected).count();
            confirm(
                ui.ctx(),
                &format!(
                    "¿Quitar {n} apps? No se puede deshacer desde la app: se reinstalan desde la Microsoft Store."
                ),
                |yes| {
                    self.confirm = false;
                    if yes {
                        self.remove(ui.ctx());
                    }
                },
            );
        }
    }

    fn load(&mut self, ctx: &egui::Context) {
        self.loaded = true;
        self.error = None;
        let (tx, rx) = channel();
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let _ = tx.send(Msg::Listed(list()));
            ctx.request_repaint();
        });
        self.busy = Some(rx);
    }

    fn remove(&mut self, ctx: &egui::Context) {
        let fulls: Vec<String> = self
            .rows
            .iter()
            .filter(|r| r.selected)
            .map(|r| r.full.clone())
            .collect();
        for full in &fulls {
            self.statuses.remove(full);
        }
        let (tx, rx) = channel();
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let results = fulls
                .into_iter()
                .map(|full| {
                    let script = format!("Remove-AppxPackage -Package '{}'", quote(&full));
                    let result = system::powershell(&script).map(|_| "Quitada".to_string());
                    (full, result)
                })
                .collect();
            let _ = tx.send(Msg::Removed(results));
            ctx.request_repaint();
        });
        self.busy = Some(rx);
    }

    fn poll(&mut self, ctx: &egui::Context) {
        let Some(rx) = &self.busy else { return };
        let Ok(msg) = rx.try_recv() else { return };
        self.busy = None;
        match msg {
            Msg::Listed(Ok(packages)) => {
                self.rows = packages
                    .into_iter()
                    .map(|p| {
                        let suggested = is_suggested(&p.n);
                        Row {
                            name: p.n,
                            full: p.f,
                            suggested,
                            selected: suggested,
                        }
                    })
                    .collect();
            }
            Msg::Listed(Err(e)) => self.error = Some(format!("No se pudo leer la lista: {e}")),
            Msg::Removed(results) => {
                for (full, result) in results {
                    self.statuses.insert(full, result);
                }
                self.load(ctx);
            }
        }
    }
}

fn list() -> Result<Vec<Package>, String> {
    let json = system::powershell(
        "ConvertTo-Json -Compress -InputObject @(Get-AppxPackage | \
         Where-Object { -not $_.IsFramework -and -not $_.NonRemovable -and $_.SignatureKind -eq 'Store' } | \
         Select-Object Name, PackageFullName)",
    )?;
    if json.is_empty() || json == "null" {
        return Ok(Vec::new());
    }
    serde_json::from_str(&json).map_err(|e| e.to_string())
}

fn is_suggested(name: &str) -> bool {
    SUGERIDAS.iter().any(|p| name.starts_with(p))
}

fn quote(s: &str) -> String {
    s.replace('\'', "''")
}

fn confirm(ctx: &egui::Context, text: &str, mut answer: impl FnMut(bool)) {
    egui::Window::new("Confirmar")
        .collapsible(false)
        .resizable(false)
        .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
        .show(ctx, |ui| {
            ui.label(text);
            ui.add_space(6.0);
            ui.horizontal(|ui| {
                let yes = egui::Button::new(RichText::new("Sí").strong().color(theme::BG))
                    .fill(theme::ACCENT)
                    .corner_radius(egui::CornerRadius::same(6));
                if ui.add(yes).clicked() {
                    answer(true);
                }
                if ui.button("Cancelar").clicked() {
                    answer(false);
                }
            });
        });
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
