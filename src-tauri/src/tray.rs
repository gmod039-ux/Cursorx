//! System tray integration.
//!
//! The tray is created or removed based on the `tray_enabled` setting. When
//! present, closing the main window hides it instead of exiting, and the tray
//! menu offers "Show CursorX" and "Quit CursorX".

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager};

/// Id of the tray icon, used to find/remove it.
pub const TRAY_ID: &str = "main";

/// Creates the tray when `enabled` is true (idempotent), or removes it when
/// false. Failures are logged, never fatal.
pub fn ensure_tray(app: &AppHandle, enabled: bool) {
    if enabled {
        if app.tray_by_id(TRAY_ID).is_some() {
            return;
        }
        let Ok(show) = MenuItem::with_id(app, "show", "Show CursorX", true, None::<&str>) else {
            return;
        };
        let Ok(quit) = MenuItem::with_id(app, "quit", "Quit CursorX", true, None::<&str>) else {
            return;
        };
        let Ok(menu) = Menu::with_items(app, &[&show, &quit]) else {
            return;
        };

        let mut builder = TrayIconBuilder::with_id(TRAY_ID)
            .menu(&menu)
            .show_menu_on_left_click(false)
            .on_menu_event(|app, event| match event.id.as_ref() {
                "show" => {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.unminimize();
                        let _ = window.set_focus();
                    }
                }
                "quit" => {
                    app.exit(0);
                }
                _ => {}
            });
        if let Some(icon) = app.default_window_icon() {
            builder = builder.icon(icon.clone());
        }
        if let Err(err) = builder.build(app) {
            eprintln!("[cursorx] failed to create tray icon: {err}");
        }
    } else if app.tray_by_id(TRAY_ID).is_some() {
        app.remove_tray_by_id(TRAY_ID);
    }
}
