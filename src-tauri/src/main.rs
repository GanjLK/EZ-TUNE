#![windows_subsystem = "windows"]

mod appx;
mod backup;
mod catalog;
mod commands;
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
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar la ventana");
}
