use std::path::PathBuf;
use std::sync::mpsc::{channel, Receiver};

use eframe::egui::{self, RichText};

use crate::appx::AppsTab;
use crate::backup;
use crate::catalog::Risk;
use crate::plan::{self, Change, Group, Snapshot};
use crate::system;
use crate::theme;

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
        theme::apply(&cc.egui_ctx);
        let mut app = Self {
            tab: Tab::Services,
            snapshot: None,
            changes: Vec::new(),
            maximo: true,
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

    fn pending_group(&self, group: Group) -> usize {
        self.changes.iter().filter(|c| c.group == group && c.selected && c.pending()).count()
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

        let (title, desc) = match group {
            Group::Services => ("Servicios", "Servicios del sistema que se pueden deshabilitar para reducir telemetría y consumo."),
            Group::Tasks => ("Tareas", "Tareas programadas de telemetría, diagnósticos y publicidad."),
            Group::Privacy => ("Privacidad", "Políticas de privacidad y telemetría en el registro."),
        };
        let pend = self.changes.iter().filter(|c| c.group == group && c.pending()).count();
        let ok = self.changes.iter().filter(|c| c.group == group && !c.pending()).count();
        theme::header(ui, title, desc, &format!("{pend} por cambiar · {ok} ya optimizados"));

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
            ui.label(RichText::new("Modo máximo: lo que iba a Manual pasa a Deshabilitado, salvo StorSvc, RasMan, CDPSvc y WSearch.").small().color(theme::TEXT_DIM));
        }
        ui.add_space(4.0);

        let filter = self.filter.to_lowercase();
        egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
            egui::Grid::new(("grid", group as u8)).num_columns(5).spacing(egui::vec2(18.0, 8.0)).show(ui, |ui| {
                for h in ["", "Nombre", "Actual → Objetivo", "Riesgo", "Resultado"] {
                    ui.label(RichText::new(h).small().color(theme::TEXT_DIM));
                }
                ui.end_row();
                let rows = self.changes.iter_mut().filter(|c| c.group == group && c.label.to_lowercase().contains(&filter));
                for c in rows {
                    let pending = c.pending();
                    ui.add_enabled(idle && pending, egui::Checkbox::without_text(&mut c.selected));
                    let name_color = if pending { theme::TEXT } else { theme::TEXT_DIM };
                    ui.label(RichText::new(&c.label).strong().color(name_color));
                    if pending {
                        ui.horizontal(|ui| {
                            ui.label(RichText::new(c.before.describe()).color(theme::TEXT_DIM));
                            ui.label(RichText::new("→").color(theme::TEXT_DIM));
                            ui.label(RichText::new(c.after.describe()).color(theme::ACCENT).strong());
                        });
                    } else {
                        ui.label(RichText::new(format!("{} · ya está así", c.before.describe())).color(theme::TEXT_DIM));
                    }
                    match c.risk {
                        Risk::Safe => theme::badge(ui, "Seguro", theme::OK, theme::SAFE_BG),
                        Risk::Aggressive => theme::badge(ui, "Agresivo", theme::WARNING, theme::WARN_BG),
                    };
                    match &c.status {
                        Some(Ok(s)) => { ui.label(RichText::new(s).color(theme::OK)); }
                        Some(Err(e)) => { ui.label(RichText::new(format!("Error: {e}")).color(theme::ERROR)); }
                        None => { ui.label(""); }
                    };
                    ui.end_row();
                }
            });
        });
    }

    fn backups_tab(&mut self, ui: &mut egui::Ui) {
        let idle = self.busy.is_none();
        theme::header(ui, "Respaldos", "Copias del estado anterior, para restaurar.", &format!("{} respaldos", self.backups.len()));
        ui.horizontal(|ui| {
            if ui.button("Actualizar lista").clicked() {
                self.refresh_backups();
            }
            if ui.button("Abrir carpeta").clicked() {
                let _ = std::fs::create_dir_all(backup::dir());
                let _ = std::process::Command::new("explorer").arg(backup::dir()).spawn();
            }
        });
        ui.label(RichText::new("Cada vez que aplicas cambios se guarda el estado anterior. Las apps quitadas no se restauran desde aquí: se reinstalan desde la Microsoft Store.").small().color(theme::TEXT_DIM));
        ui.add_space(4.0);
        if self.backups.is_empty() {
            ui.label(RichText::new("Todavía no hay respaldos.").color(theme::TEXT_DIM));
        }
        egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
            for (path, count) in &self.backups {
                ui.horizontal(|ui| {
                    ui.label(path.file_name().unwrap_or_default().to_string_lossy());
                    match count {
                        Ok(n) => {
                            ui.label(RichText::new(format!("{n} ajustes")).color(theme::TEXT_DIM));
                            if ui.add_enabled(idle, egui::Button::new("Restaurar")).clicked() {
                                self.confirm_restore = Some(path.clone());
                            }
                        }
                        Err(e) => {
                            ui.label(RichText::new(format!("ilegible: {e}")).color(theme::ERROR));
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

impl eframe::App for App {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        self.poll(&ctx);

        egui::Panel::left("nav")
            .resizable(false)
            .default_size(180.0)
            .frame(egui::Frame::new().fill(theme::SURFACE).inner_margin(egui::Margin::same(10)))
            .show(ui, |ui| {
                ui.add_space(2.0);
                ui.label(RichText::new("Debloat").heading().strong());
                ui.label(RichText::new("Ajustes de Windows").small().color(theme::TEXT_DIM));
                ui.add_space(8.0);
                let apps = self.apps.selected_count();
                for (tab, name, count) in [
                    (Tab::Services, "Servicios", Some(self.pending_group(Group::Services))),
                    (Tab::Tasks, "Tareas", Some(self.pending_group(Group::Tasks))),
                    (Tab::Privacy, "Privacidad", Some(self.pending_group(Group::Privacy))),
                    (Tab::Apps, "Apps", Some(apps)),
                    (Tab::Backups, "Respaldos", None),
                ] {
                    if nav_row(ui, self.tab == tab, name, count).clicked() {
                        self.tab = tab;
                    }
                }
            });

        egui::CentralPanel::default()
            .frame(egui::Frame::new().fill(theme::BG).inner_margin(egui::Margin::same(16)))
            .show(ui, |ui| match self.tab {
                Tab::Services => self.changes_tab(ui, Group::Services),
                Tab::Tasks => self.changes_tab(ui, Group::Tasks),
                Tab::Privacy => self.changes_tab(ui, Group::Privacy),
                Tab::Apps => self.apps.ui(ui),
                Tab::Backups => self.backups_tab(ui),
            });

        let pending = self.changes.iter().filter(|c| c.selected && c.pending()).count();
        egui::Panel::bottom("actions")
            .frame(egui::Frame::new().fill(theme::SURFACE).inner_margin(egui::Margin::symmetric(16, 10)))
            .show(ui, |ui| {
                egui::CollapsingHeader::new(RichText::new(format!("Registro ({})", self.log.len())).small())
                    .default_open(false)
                    .show(ui, |ui| {
                        egui::ScrollArea::vertical().max_height(120.0).stick_to_bottom(true).show(ui, |ui| {
                            for line in &self.log {
                                ui.label(RichText::new(line).small().color(theme::TEXT_DIM));
                            }
                        });
                    });
                ui.add_space(4.0);
                ui.horizontal(|ui| {
                    let idle = self.busy.is_none();
                    if let Some((what, _)) = &self.busy {
                        ui.spinner();
                        ui.label(RichText::new(what).color(theme::TEXT_DIM));
                    } else {
                        ui.label(RichText::new(format!("{pending} cambios seleccionados")).small().color(theme::TEXT_DIM));
                    }
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let apply = egui::Button::new(RichText::new(format!("Aplicar {pending} cambios")).strong().color(theme::BG))
                            .fill(theme::ACCENT)
                            .corner_radius(egui::CornerRadius::same(6));
                        if ui.add_enabled(idle && pending > 0, apply).clicked() {
                            self.confirm_apply = true;
                        }
                        if ui.add_enabled(idle, egui::Button::new("Volver a escanear")).clicked() {
                            self.scan(&ctx);
                        }
                    });
                });
            });

        self.dialogs(&ctx);
    }
}

/// Fila de navegación del panel lateral, con el contador de cambios a la derecha.
fn nav_row(ui: &mut egui::Ui, selected: bool, label: &str, count: Option<usize>) -> egui::Response {
    let (rect, resp) = ui.allocate_exact_size(egui::vec2(ui.available_width(), 34.0), egui::Sense::click());
    if selected || resp.hovered() {
        let bg = if selected { theme::ACCENT_SOFT } else { theme::RAISED };
        ui.painter().rect_filled(rect, egui::CornerRadius::same(6), bg);
    }
    let text_color = if selected { theme::TEXT } else { theme::TEXT_DIM };
    ui.painter().text(
        egui::pos2(rect.left() + 12.0, rect.center().y),
        egui::Align2::LEFT_CENTER,
        label,
        egui::FontId::proportional(14.0),
        text_color,
    );
    if let Some(n) = count {
        let text = n.to_string();
        let font = egui::FontId::proportional(12.0);
        let galley = ui.painter().layout_no_wrap(text.clone(), font.clone(), theme::ACCENT);
        let w = galley.size().x + 14.0;
        let badge_rect = egui::Rect::from_center_size(
            egui::pos2(rect.right() - 12.0 - w / 2.0, rect.center().y),
            egui::vec2(w, 20.0),
        );
        ui.painter().rect_filled(badge_rect, egui::CornerRadius::same(10), theme::RAISED);
        ui.painter().text(badge_rect.center(), egui::Align2::CENTER_CENTER, text, font, theme::ACCENT);
    }
    resp
}
