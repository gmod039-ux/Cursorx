mod autostart;
mod commands;
mod domain;
mod error;
mod platform;
mod storage;
mod tray;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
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
            app.manage(store.clone());

            // System tray + close-to-tray, driven by the stored preference.
            let settings = store.settings();
            if settings.tray_enabled {
                tray::ensure_tray(app.handle(), true);
            }
            if let Some(window) = app.get_webview_window("main") {
                let close_window = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        if close_window
                            .app_handle()
                            .tray_by_id(tray::TRAY_ID)
                            .is_some()
                        {
                            api.prevent_close();
                            let _ = close_window.hide();
                        }
                    }
                });
                if settings.start_minimized && settings.tray_enabled {
                    let _ = window.hide();
                }
            }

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
            commands::packs::get_pack_preview,
            commands::packs::toggle_pack_favorite,
            commands::packs::touch_pack_used,
            commands::apply::apply_pack,
            commands::apply::restore_defaults,
            commands::apply::list_backups,
            commands::apply::restore_backup,
            commands::apply::delete_backup,
            commands::originals::install_original_pack,
            commands::diagnostics::get_diagnostics,
            commands::presets::create_preset_from_current,
            commands::presets::create_preset_from_pack,
            commands::presets::update_preset_name,
            commands::presets::delete_preset,
            commands::presets::apply_preset,
            commands::presets::duplicate_preset,
            commands::presets::toggle_preset_favorite,
            commands::presets::export_preset_to_file,
            commands::presets::import_preset_from_file,
            commands::settings::set_auto_start,
            commands::settings::set_tray_enabled,
            commands::settings::open_accessibility_settings,
            commands::settings::open_data_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
