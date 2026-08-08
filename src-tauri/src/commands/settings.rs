//! Settings commands with platform side effects.

use std::sync::Arc;

use tauri::State;

use crate::background;
use crate::domain::settings::AppSettings;
use crate::error::CmdResult;
use crate::storage::Store;
use crate::autostart;

/// Toggles launch-at-sign-in and persists the preference. The registration
/// reflects the current "launch minimized" preference so the app can start
/// hidden in the tray at sign-in.
#[tauri::command]
pub async fn set_auto_start(store: State<'_, Arc<Store>>, enabled: bool) -> CmdResult<AppSettings> {
    let settings = store.settings();
    autostart::set_autostart(enabled, settings.start_minimized)?;
    let mut settings = settings;
    settings.auto_start = enabled;
    store.set_settings(&settings)?;
    Ok(settings)
}

/// Persists the "close to tray" preference. Closing the main window hides the
/// app in the tray when enabled, or quits it entirely when disabled.
#[tauri::command]
pub async fn set_close_to_tray(
    store: State<'_, Arc<Store>>,
    enabled: bool,
) -> CmdResult<AppSettings> {
    let mut settings = store.settings();
    settings.close_to_tray = enabled;
    store.set_settings(&settings)?;
    Ok(settings)
}

/// Persists the "launch minimized" preference and, when auto-start is active,
/// refreshes the OS registration so CursorX starts hidden in the tray at
/// sign-in.
#[tauri::command]
pub async fn set_start_minimized(
    store: State<'_, Arc<Store>>,
    enabled: bool,
) -> CmdResult<AppSettings> {
    let mut settings = store.settings();
    settings.start_minimized = enabled;
    store.set_settings(&settings)?;
    if settings.auto_start {
        autostart::set_autostart(true, enabled)?;
    }
    Ok(settings)
}

/// Opens the macOS Accessibility settings pane, where cursor size and color
/// are configured. Unsupported on other platforms.
#[tauri::command]
pub async fn open_accessibility_settings() -> CmdResult<()> {
    #[cfg(target_os = "macos")]
    {
        tauri_plugin_opener::open_url(crate::platform::macos::ACCESSIBILITY_URL, None::<&str>)
            .map_err(|e| {
                crate::error::AppError::new(
                    crate::error::AppErrorCode::Io,
                    "failed to open macOS accessibility settings",
                )
                .with_detail(e.to_string())
            })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err(crate::error::AppError::new(
            crate::error::AppErrorCode::UnsupportedPlatform,
            "accessibility settings are only available on macOS",
        ))
    }
}

/// Reveals the CursorX data folder (packs, presets, backups) in the system
/// file manager.
#[tauri::command]
pub async fn open_data_folder(store: State<'_, Arc<Store>>) -> CmdResult<()> {
    let dir = store.root().to_path_buf();
    tauri_plugin_opener::reveal_item_in_dir(&dir).map_err(|e| {
        crate::error::AppError::new(
            crate::error::AppErrorCode::Io,
            "failed to reveal data folder",
        )
        .with_detail(e.to_string())
    })
}

/// Imports a locally chosen image as the active profile's background. The
/// image is copied into the profile's scope and the reference is persisted in
/// the scoped settings, so the guest and each Google account keep fully
/// independent backgrounds. Selecting an image clears any built-in preset.
#[tauri::command]
pub async fn set_background_image(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<AppSettings> {
    let abs = background::import_image(&store, &path)?;
    let mut settings = store.settings();
    settings.background_preset = None;
    settings.background_image = Some(abs);
    store.set_settings(&settings)?;
    Ok(settings)
}

/// Clears any custom background (imported image or built-in preset), returning
/// the app to its plain themed background.
#[tauri::command]
pub async fn reset_background(store: State<'_, Arc<Store>>) -> CmdResult<AppSettings> {
    background::clear_image(&store)?;
    let mut settings = store.settings();
    settings.background_preset = None;
    settings.background_image = None;
    store.set_settings(&settings)?;
    Ok(settings)
}
