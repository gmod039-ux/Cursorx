//! System tray integration.
//!
//! The tray is always present while CursorX runs; it is the anchor for the
//! background-mode lifecycle. Its menu offers opening the window, reapplying
//! the last used cursor pack, restoring defaults, jumping to Settings, and
//! fully quitting the application. Closing the main window hides it (when the
//! "close to tray" preference is on) instead of exiting.

use std::sync::Arc;

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

use crate::commands::apply::{apply_pack_by_id, restore_defaults_internal};
use crate::storage::Store;

/// Id of the tray icon, used to find/remove it.
pub const TRAY_ID: &str = "main";

/// Serializes tray-triggered apply/restore operations so concurrent tray
/// actions never fight over the cursor scheme.
static ACTION_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

/// Creates the tray icon (idempotent). Failures are logged, never fatal.
pub fn ensure_tray(app: &AppHandle) {
    if app.tray_by_id(TRAY_ID).is_some() {
        return;
    }
    let Ok(open) = MenuItem::with_id(app, "open", "Open CursorX", true, None::<&str>) else {
        return;
    };
    let Ok(apply) = MenuItem::with_id(
        app,
        "apply",
        "Apply last used cursor pack",
        true,
        None::<&str>,
    ) else {
        return;
    };
    let Ok(restore) = MenuItem::with_id(
        app,
        "restore",
        "Restore default cursors",
        true,
        None::<&str>,
    ) else {
        return;
    };
    let Ok(settings) = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>) else {
        return;
    };
    let Ok(quit) = MenuItem::with_id(app, "quit", "Quit CursorX", true, None::<&str>) else {
        return;
    };
    let Ok(sep1) = PredefinedMenuItem::separator(app) else {
        return;
    };
    let Ok(sep2) = PredefinedMenuItem::separator(app) else {
        return;
    };
    let Ok(menu) = Menu::with_items(app, &[&open, &sep1, &apply, &restore, &sep2, &settings, &quit])
    else {
        return;
    };

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_window(app),
            "settings" => open_settings(app),
            "apply" => reapply_last_pack(app),
            "restore" => restore_defaults(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(event, TrayIconEvent::Click { .. }) {
                let app = tray.app_handle();
                show_window(app);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    if let Err(err) = builder.build(app) {
        eprintln!("[cursorx] failed to create tray icon: {err}");
    }
}

/// Shows, unminimizes, and focuses the main window.
fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Shows the main window and tells the frontend to open the Settings page.
fn open_settings(app: &AppHandle) {
    show_window(app);
    let _ = app.emit("navigate", "settings");
}

/// Reapplies the pack recorded as last active, or explains why not.
fn reapply_last_pack(app: &AppHandle) {
    let store = app.state::<Arc<Store>>().inner().clone();
    let app = app.clone();
    std::thread::spawn(move || {
        let _guard = ACTION_LOCK.lock();
        match store.settings().last_active_pack_id {
            Some(id) => match apply_pack_by_id(&store, &id) {
                Ok(report) => notify(
                    &app,
                    "Cursor pack applied",
                    &format!(
                        "{} cursor slot{} set.",
                        report.slots_changed,
                        if report.slots_changed == 1 { "" } else { "s" }
                    ),
                ),
                Err(err) => notify_error(&app, "Could not reapply cursor pack", &err),
            },
            None => notify(&app, "No active cursor pack", "Apply a pack first, then use this tray action to reapply it."),
        }
    });
}

/// Restores the platform's built-in default cursors from the tray.
fn restore_defaults(app: &AppHandle) {
    let store = app.state::<Arc<Store>>().inner().clone();
    let app = app.clone();
    std::thread::spawn(move || {
        let _guard = ACTION_LOCK.lock();
        match restore_defaults_internal(&store) {
            Ok(_) => notify(&app, "Defaults restored", "CursorX reset the system cursors to their originals."),
            Err(err) => notify_error(&app, "Could not restore defaults", &err),
        }
    });
}

/// Posts an OS notification through the notification plugin.
fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_plugin_notification::NotificationExt;
    let _ = app.notification().builder().title(title).body(body).show();
}

fn notify_error(app: &AppHandle, title: &str, err: &crate::error::AppError) {
    let detail = err.detail.as_deref().unwrap_or(&err.message);
    notify(app, title, detail);
}

/// Convenience re-export so callers can send the background-mode toast
/// without depending on the plugin trait directly.
pub fn notify_background(app: &AppHandle) {
    notify(
        app,
        "CursorX is still running in the background.",
        "Open CursorX from the tray icon at any time.",
    );
}
