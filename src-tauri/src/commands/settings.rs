//! Settings commands with platform side effects.

use std::sync::Arc;

use tauri::{AppHandle, State};

use crate::domain::settings::AppSettings;
use crate::error::CmdResult;
use crate::storage::Store;
use crate::{autostart, tray};

/// Toggles launch-at-sign-in and persists the preference.
#[tauri::command]
pub async fn set_auto_start(store: State<'_, Arc<Store>>, enabled: bool) -> CmdResult<AppSettings> {
    autostart::set_autostart(enabled)?;
    let mut settings = store.settings();
    settings.auto_start = enabled;
    store.set_settings(&settings)?;
    Ok(settings)
}

/// Toggles the system tray (and close-to-tray behavior) and persists it.
#[tauri::command]
pub async fn set_tray_enabled(
    store: State<'_, Arc<Store>>,
    app: AppHandle,
    enabled: bool,
) -> CmdResult<AppSettings> {
    tray::ensure_tray(&app, enabled);
    let mut settings = store.settings();
    settings.tray_enabled = enabled;
    store.set_settings(&settings)?;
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
