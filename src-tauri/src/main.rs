#![windows_subsystem = "windows"]

mod appx;
mod backup;
mod brave;
mod catalog;
mod chromium;
mod cleanup;
mod commands;
mod edge;
mod monitor;
mod plan;
mod system;

fn main() {
    if !system::is_admin() {
        system::relaunch_as_admin();
        return;
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::scan,
            commands::apply,
            commands::list_backups,
            commands::restore,
            commands::open_backups_folder,
            commands::list_apps,
            commands::remove_apps,
            commands::device_info,
            commands::edge_status,
            commands::remove_edge,
            commands::chromium_status,
            commands::install_chromium,
            commands::brave_status,
            commands::install_brave,
            commands::system_metrics,
            commands::scan_cleanup,
            commands::run_cleanup,
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar la ventana");
}
