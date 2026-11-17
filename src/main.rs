#![windows_subsystem = "windows"]

mod app;
mod appx;
mod backup;
mod catalog;
mod plan;
mod system;
mod theme;

use eframe::egui;

fn main() -> eframe::Result {
    if !system::is_admin() {
        system::relaunch_as_admin();
        return Ok(());
    }
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Debloat")
            .with_inner_size([920.0, 640.0])
            .with_min_inner_size([640.0, 420.0]),
        ..Default::default()
    };
    eframe::run_native("Debloat", options, Box::new(|cc| Ok(Box::new(app::App::new(cc)))))
}
