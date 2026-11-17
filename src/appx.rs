use eframe::egui;

#[derive(Default)]
pub struct AppsTab {}

impl AppsTab {
    pub fn ui(&mut self, ui: &mut egui::Ui) {
        ui.label("Pendiente");
    }
}
