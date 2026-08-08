mod autostart;
mod auth;
mod background;
mod commands;
mod domain;
mod error;
mod platform;
mod profile;
mod storage;
mod tray;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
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

            // Restore the persisted session's account scope so all user data
            // starts scoped to the right account (the guest root when signed
            // out). This runs synchronously before any command can fire, so
            // the UI never reads the wrong account's data after a restart.
            let auth_store = auth::AuthStore::new(store.root());
            match auth_store.load() {
                Ok(Some(profile)) => match store.set_active_account(&profile.id) {
                    Ok(()) => eprintln!(
                        "[cursorx] storage: restored account scope for {:?}",
                        profile.email
                    ),
                    Err(err) => eprintln!(
                        "[cursorx] storage: failed to restore account scope: {err:?}"
                    ),
                },
                Ok(None) => {}
                Err(err) => eprintln!(
                    "[cursorx] storage: could not restore the sign-in session: {err:?}"
                ),
            }

            // Count this launch for the active profile's progression.
            if let Err(err) = store.record_launch() {
                eprintln!("[cursorx] progression: failed to record launch: {err:?}");
            }

            // Playtime tracker: accumulates wall-clock time the process is
            // actually running and persists it into the active profile's
            // scope. It runs for the whole application lifetime and keeps
            // working while the window is hidden in the tray.
            {
                let store = store.clone();
                std::thread::spawn(move || {
                    use std::time::{Duration, Instant};
                    const TICK: Duration = Duration::from_secs(5);
                    let mut last = Instant::now();
                    let mut scope = store.scope_dir();
                    loop {
                        std::thread::sleep(TICK);
                        let now = Instant::now();
                        let next_scope = store.scope_dir();
                        if next_scope != scope {
                            // The profile switched (sign-in/out/account switch):
                            // never attribute time across scopes.
                            scope = next_scope;
                            last = now;
                            continue;
                        }
                        let elapsed = now.duration_since(last).as_secs() as i64;
                        last = now;
                        if elapsed > 0 {
                            if let Err(err) = store.add_playtime(elapsed) {
                                eprintln!("[cursorx] progression: failed to persist playtime: {err:?}");
                            }
                        }
                    }
                });
            }

            // The tray is the anchor of the background-mode lifecycle and is
            // always present while CursorX runs.
            tray::ensure_tray(app.handle());

            let settings = store.settings();
            if let Some(window) = app.get_webview_window("main") {
                // Close-to-tray: hide the window and keep running, or fully
                // quit when the preference is disabled. The setting is read
                // live on every close so toggling it applies immediately.
                let close_window = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        let app_handle = close_window.app_handle();
                        let store = app_handle.state::<std::sync::Arc<storage::Store>>();
                        if store.settings().close_to_tray {
                            api.prevent_close();
                            let _ = close_window.hide();
                            tray::notify_background(app_handle);
                        }
                    }
                });

                // Launch minimized: the window is created hidden (see
                // tauri.conf.json) and shown here unless the app should start
                // silently in the tray (preference or `--hidden` autostart
                // flag).
                let hidden_flag = std::env::args().any(|a| a == autostart::HIDDEN_ARG);
                if settings.start_minimized || hidden_flag {
                    let _ = window.hide();
                } else {
                    let _ = window.show();
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::auth::sign_in_with_google,
            commands::auth::sign_out,
            commands::auth::get_current_profile,
            commands::auth::update_profile_name,
            commands::auth::update_profile_avatar,
            commands::progression::get_progression,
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
            commands::settings::set_close_to_tray,
            commands::settings::set_start_minimized,
            commands::settings::set_background_image,
            commands::settings::reset_background,
            commands::settings::open_accessibility_settings,
            commands::settings::open_data_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
