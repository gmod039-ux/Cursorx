//! Diagnostics: a single command that reports the full health of the
//! application so users (and future support flows) can inspect the runtime
//! state without digging into log files.

use std::sync::Arc;

use serde::Serialize;
use tauri::State;

use crate::domain::settings::AppSettings;
use crate::error::CmdResult;
use crate::platform::PlatformInfo;
use crate::storage::Store;

/// A compact runtime summary surfaced on the Settings page.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Diagnostics {
    pub platform: PlatformInfo,
    /// Name of the active platform provider.
    pub provider: String,
    /// Absolute path of the application data directory.
    pub data_dir: String,
    /// Total installed packs.
    pub pack_count: usize,
    /// Packs that belong to the "CursorX Originals" collection.
    pub original_count: usize,
    /// Saved presets.
    pub preset_count: usize,
    /// Automatic scheme backups.
    pub backup_count: usize,
    /// Name of the currently active pack, if any.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_pack_name: Option<String>,
    /// Snapshot of the persisted settings (theme, behavior, …).
    pub settings: AppSettings,
    /// Human-readable warnings about the current runtime state.
    pub warnings: Vec<String>,
}

/// Collects and returns the full diagnostics snapshot.
#[tauri::command]
pub async fn get_diagnostics(store: State<'_, Arc<Store>>) -> CmdResult<Diagnostics> {
    let platform = PlatformInfo::current();
    let settings = store.settings();
    let packs = store.list_packs();
    let presets = store.list_presets();
    let backups = crate::storage::backups::list_backups(&store)?;

    let active_pack_name = settings
        .last_active_pack_id
        .as_ref()
        .and_then(|id| packs.iter().find(|p| &p.id.0 == id))
        .map(|p| p.name.clone());

    let original_count = packs.iter().filter(|p| p.origin.is_some()).count();

    let mut warnings = Vec::new();
    if !platform.capabilities.supports_system_cursor {
        warnings.push(
            "This platform cannot replace the global system cursor. CursorX Originals can still be installed and previewed here; they apply on Windows."
                .to_string(),
        );
    }
    if packs.is_empty() {
        warnings.push("No cursor packs are installed yet.".to_string());
    }
    if backups.is_empty() {
        warnings.push(
            "No automatic backups exist yet — they are created before each apply.".to_string(),
        );
    }

    Ok(Diagnostics {
        platform,
        provider: platform_provider_name().to_string(),
        data_dir: store.root().display().to_string(),
        pack_count: packs.len(),
        original_count,
        preset_count: presets.len(),
        backup_count: backups.len(),
        active_pack_name,
        settings,
        warnings,
    })
}

/// Returns the name of the active platform provider, for diagnostics.
fn platform_provider_name() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "windows"
    }
    #[cfg(target_os = "macos")]
    {
        "macos"
    }
    #[cfg(target_os = "linux")]
    {
        "macos (compatibility)"
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        "unknown"
    }
}
