use std::path::PathBuf;
use std::sync::mpsc::{channel, Receiver};

use eframe::egui::{self, Color32, RichText};

use crate::appx::AppsTab;
use crate::backup;
use crate::catalog::Risk;
use crate::plan::{self, Change, Group, Snapshot};
use crate::system;

enum Msg {
    Scanned(Result<Snapshot, String>),
    Applied { results: Vec<(usize, Result<String, String>)>, log: Vec<String> },
    Restored(Vec<String>),
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab {
    Services,
    Tasks,
    Privacy,
    Apps,
    Backups,
}

pub struct App {
    tab: Tab,
    snapshot: Option<Snapshot>,
    changes: Vec<Change>,
    maximo: bool,
    filter: String,
    log: Vec<String>,
    busy: Option<(String, Receiver<Msg>)>,
    confirm_apply: bool,
    confirm_restore: Option<PathBuf>,
    backups: Vec<(PathBuf, Result<usize, String>)>,
    apps: AppsTab,
}

impl App {
    pub fn new(cc: &eframe::CreationContext) -> Self {
        let mut app = Self {
            tab: Tab::Services,
            snapshot: None,
            changes: Vec::new(),
            maximo: false,
            filter: String::new(),
            log: Vec::new(),
            busy: None,
            confirm_apply: false,
            confirm_restore: None,
            backups: Vec::new(),
            apps: AppsTab::default(),
        };
        app.scan(&cc.egui_ctx);
        app.refresh_backups();
        app
    }

    fn spawn(&mut self, ctx: &egui::Context, what: &str, job: impl FnOnce() -> Msg + Send + 'static) {
        if self.busy.is_some() {
            return;
        }
        let (tx, rx) = channel();
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let _ = tx.send(job());
            ctx.request_repaint();
        });
        self.busy = Some((what.into(), rx));
    }

    fn scan(&mut self, ctx: &egui::Context) {
        self.spawn(ctx, "Leyendo el estado del sistema…", || Msg::Scanned(Snapshot::capture()));
    }

    /// Reconstruye el plan sin perder la selección ni el resultado de cada fila.
    fn rebuild(&mut self) {
        let Some(snap) = &self.snapshot else { return };
        let mut fresh = plan::build(snap, self.maximo);
        for c in &mut fresh {
            if let Some(old) = self.changes.iter().find(|o| o.group == c.group && o.label == c.label) {
                c.selected = old.selected && c.pending();
                c.status = old.status.clone();
            }
        }
        self.changes = fresh;
    }

    fn refresh_backups(&mut self) {
        self.backups = backup::list()
            .into_iter()
            .map(|p| {
                let n = backup::load(&p).map(|b| b.settings.len());
                (p, n)
            })
            .collect();
    }

    fn apply(&mut self, ctx: &egui::Context) {
        let jobs: Vec<_> = self
            .changes
            .iter()
            .enumerate()
            .filter(|(_, c)| c.selected && c.pending())
            .map(|(i, c)| (i, c.before.clone(), c.after.clone()))
            .collect();
        self.spawn(ctx, "Aplicando cambios…", move || {
            let mut log = Vec::new();
            match backup::save(jobs.iter().map(|j| j.1.clone()).collect()) {
                Ok(path) => log.push(format!("Respaldo guardado en {}", path.display())),
                Err(e) => {
                    log.push(format!("No se pudo guardar el respaldo, no se aplicó nada: {e}"));
                    return Msg::Applied { results: Vec::new(), log };
                }
            }
            log.push(system::create_restore_point());
            let results = jobs.into_iter().map(|(i, _, after)| (i, system::apply(&after))).collect();
            log.push("Listo. Reinicia el equipo para que todo surta efecto.".into());
            Msg::Applied { results, log }
        });
    }

    fn restore(&mut self, ctx: &egui::Context, path: PathBuf) {
        self.spawn(ctx, "Restaurando respaldo…", move || {
            let b = match backup::load(&path) {
                Ok(b) => b,
                Err(e) => return Msg::Restored(vec![e]),
            };
            let mut log = vec![format!("Restaurando {}", path.display())];
            for s in &b.settings {
                if let Err(e) = system::apply(s) {
                    log.push(format!("Error en {s:?}: {e}"));
                }
            }
            log.push(format!("Restaurados {} ajustes. Reinicia para completar.", b.settings.len()));
            Msg::Restored(log)
        });
    }

    fn poll(&mut self, ctx: &egui::Context) {
        let Some((_, rx)) = &self.busy else { return };
        let Ok(msg) = rx.try_recv() else { return };
        self.busy = None;
        match msg {
            Msg::Scanned(Ok(snap)) => {
                self.snapshot = Some(snap);
                self.rebuild();
            }
            Msg::Scanned(Err(e)) => self.log.push(format!("Error al leer el sistema: {e}")),
            Msg::Applied { results, log } => {
                let ok = results.iter().filter(|r| r.1.is_ok()).count();
                for (i, r) in results {
                    self.changes[i].status = Some(r);
                }
                self.log.extend(log);
                self.log.push(format!("{ok} cambios aplicados."));
                self.refresh_backups();
                self.scan(ctx);
            }
            Msg::Restored(log) => {
                self.log.extend(log);
                self.scan(ctx);
            }
        }
    }

    fn changes_tab(&mut self, ui: &mut egui::Ui, group: Group) {
        let idle = self.busy.is_none();
        ui.horizontal(|ui| {
            if group == Group::Services
                && ui.add_enabled(idle, egui::Checkbox::new(&mut self.maximo, "Modo máximo")).changed()
            {
                self.rebuild();
            }
            let mut select = |pick: &dyn Fn(&Change) -> bool| {
                for c in self.changes.iter_mut().filter(|c| c.group == group) {
                    c.selected = c.pending() && pick(c);
                }
            };
            if ui.add_enabled(idle, egui::Button::new("Solo seguros")).clicked() {
                select(&|c| c.risk == Risk::Safe);
            }
            if ui.add_enabled(idle, egui::Button::new("Todo")).clicked() {
                select(&|_| true);
            }
            if ui.add_enabled(idle, egui::Button::new("Nada")).clicked() {
                select(&|_| false);
            }
            ui.add(egui::TextEdit::singleline(&mut self.filter).hint_text("Buscar…").desired_width(180.0));
        });
        if group == Group::Services && self.maximo {
            ui.label(RichText::new("Modo máximo: lo que iba a Manual pasa a Deshabilitado, salvo StorSvc, RasMan, CDPSvc y WSearch.").small().weak());
        }
        ui.separator();

        let filter = self.filter.to_lowercase();
        egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
            egui::Grid::new(("grid", group as u8)).striped(true).num_columns(6).show(ui, |ui| {
                for h in ["", "Nombre", "Actual", "Objetivo", "Riesgo", "Resultado"] {
                    ui.strong(h);
                }
                ui.end_row();
                let rows = self.changes.iter_mut().filter(|c| c.group == group && c.label.to_lowercase().contains(&filter));
                for c in rows {
                    let pending = c.pending();
                    ui.add_enabled(idle && pending, egui::Checkbox::without_text(&mut c.selected));
                    ui.label(&c.label);
                    ui.label(c.before.describe());
                    if pending {
                        ui.label(format!("→ {}", c.after.describe()));
                    } else {
                        ui.label(RichText::new("ya está así").weak());
                    }
                    match c.risk {
                        Risk::Safe => ui.label("Seguro"),
                        Risk::Aggressive => ui.label(RichText::new("Agresivo").color(Color32::from_rgb(220, 140, 40))),
                    };
                    match &c.status {
                        Some(Ok(s)) => ui.label(RichText::new(s).color(Color32::from_rgb(80, 170, 90))),
                        Some(Err(e)) => ui.label(RichText::new(format!("Error: {e}")).color(Color32::from_rgb(210, 70, 70))),
                        None => ui.label(""),
                    };
                    ui.end_row();
                }
            });
        });
    }

    fn backups_tab(&mut self, ui: &mut egui::Ui) {
        let idle = self.busy.is_none();
        ui.horizontal(|ui| {
            if ui.button("Actualizar lista").clicked() {
                self.refresh_backups();
            }
            if ui.button("Abrir carpeta").clicked() {
                let _ = std::fs::create_dir_all(backup::dir());
                let _ = std::process::Command::new("explorer").arg(backup::dir()).spawn();
            }
        });
        ui.label(RichText::new("Cada vez que aplicas cambios se guarda el estado anterior. Las apps quitadas no se restauran desde aquí: se reinstalan desde la Microsoft Store.").small().weak());
        ui.separator();
        if self.backups.is_empty() {
            ui.label("Todavía no hay respaldos.");
        }
        egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
            for (path, count) in &self.backups {
                ui.horizontal(|ui| {
                    ui.label(path.file_name().unwrap_or_default().to_string_lossy());
                    match count {
                        Ok(n) => {
                            ui.label(RichText::new(format!("{n} ajustes")).weak());
                            if ui.add_enabled(idle, egui::Button::new("Restaurar")).clicked() {
                                self.confirm_restore = Some(path.clone());
                            }
                        }
                        Err(e) => {
                            ui.label(RichText::new(format!("ilegible: {e}")).color(Color32::from_rgb(210, 70, 70)));
                        }
                    }
                });
            }
        });
    }

    fn dialogs(&mut self, ctx: &egui::Context) {
        if self.confirm_apply {
            let n = self.changes.iter().filter(|c| c.selected && c.pending()).count();
            confirm(ctx, &format!("¿Aplicar {n} cambios? Se guardará un respaldo y un punto de restauración antes."), |yes| {
                self.confirm_apply = false;
                if yes {
                    self.apply(ctx);
                }
            });
        }
        if let Some(path) = self.confirm_restore.clone() {
            let name = path.file_name().unwrap_or_default().to_string_lossy().to_string();
            confirm(ctx, &format!("¿Restaurar {name}?"), |yes| {
                self.confirm_restore = None;
                if yes {
                    self.restore(ctx, path.clone());
                }
            });
        }
    }
}

fn confirm(ctx: &egui::Context, text: &str, mut answer: impl FnMut(bool)) {
    egui::Window::new("Confirmar")
        .collapsible(false)
        .resizable(false)
        .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
        .show(ctx, |ui| {
            ui.label(text);
            ui.horizontal(|ui| {
                if ui.button("Sí").clicked() {
                    answer(true);
                }
                if ui.button("Cancelar").clicked() {
                    answer(false);
                }
            });
        });
}

impl eframe::App for App {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        self.poll(&ctx);

        egui::Panel::top("tabs").show(ui, |ui| {
            ui.horizontal(|ui| {
                for (tab, name) in [
                    (Tab::Services, "Servicios"),
                    (Tab::Tasks, "Tareas"),
                    (Tab::Privacy, "Privacidad"),
                    (Tab::Apps, "Apps"),
                    (Tab::Backups, "Respaldos"),
                ] {
                    ui.selectable_value(&mut self.tab, tab, name);
                }
            });
        });

        let pending = self.changes.iter().filter(|c| c.selected && c.pending()).count();
        egui::Panel::bottom("actions").show(ui, |ui| {
            egui::CollapsingHeader::new(format!("Registro ({})", self.log.len())).show(ui, |ui| {
                egui::ScrollArea::vertical().max_height(120.0).stick_to_bottom(true).show(ui, |ui| {
                    for line in &self.log {
                        ui.label(line);
                    }
                });
            });
            ui.horizontal(|ui| {
                let idle = self.busy.is_none();
                if let Some((what, _)) = &self.busy {
                    ui.spinner();
                    ui.label(what);
                }
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    let label = format!("Aplicar {pending} cambios");
                    if ui.add_enabled(idle && pending > 0, egui::Button::new(label)).clicked() {
                        self.confirm_apply = true;
                    }
                    if ui.add_enabled(idle, egui::Button::new("Volver a escanear")).clicked() {
                        self.scan(&ctx);
                    }
                });
            });
        });

        egui::CentralPanel::default().show(ui, |ui| match self.tab {
            Tab::Services => self.changes_tab(ui, Group::Services),
            Tab::Tasks => self.changes_tab(ui, Group::Tasks),
            Tab::Privacy => self.changes_tab(ui, Group::Privacy),
            Tab::Apps => self.apps.ui(ui),
            Tab::Backups => self.backups_tab(ui),
        });

        self.dialogs(&ctx);
    }
}
