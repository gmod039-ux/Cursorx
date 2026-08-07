mod commands;
mod domain;
mod error;
mod platform;
mod storage;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let info = platform::PlatformInfo::current();
            eprintln!(
                "[cursorx] platform: {:?} ({}) supports_system_cursor={}",
                info.platform, info.os_label, info.supports_system_cursor
            );

            // Storage layer: JSON documents under the app data directory.
            let data_dir = app.path().app_data_dir()?;
            let store = std::sync::Arc::new(
                storage::Store::open(data_dir)
                    .map_err(|e| -> Box<dyn std::error::Error> { format!("{e:?}").into() })?,
            );
            eprintln!(
                "[cursorx] storage: {} packs, {} presets at {}",
                store.list_packs().len(),
                store.list_presets().len(),
                store.root().display()
            );
            app.manage(store);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::platform::get_platform_info,
            commands::platform::get_platform_capabilities,
            commands::cursors::read_current_scheme,
            commands::storage::list_packs,
            commands::storage::get_pack,
            commands::storage::list_presets,
            commands::storage::get_preset,
            commands::storage::get_app_settings,
            commands::storage::update_app_settings,
            commands::packs::install_pack_from_folder,
            commands::packs::install_pack_from_zip,
            commands::packs::delete_pack,
            commands::apply::apply_pack,
            commands::apply::restore_defaults,
            commands::apply::list_backups,
            commands::apply::restore_backup,
            commands::apply::delete_backup,
            commands::presets::create_preset_from_current,
            commands::presets::create_preset_from_pack,
            commands::presets::update_preset_name,
            commands::presets::delete_preset,
            commands::presets::apply_preset,
            commands::presets::export_preset_to_file,
            commands::presets::import_preset_from_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}