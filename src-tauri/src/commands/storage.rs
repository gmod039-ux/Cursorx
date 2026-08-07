use std::sync::Arc;

use tauri::State;

use crate::domain::pack::{CursorPack, PackId};
use crate::domain::preset::CursorPreset;
use crate::domain::settings::AppSettings;
use crate::error::{not_found_err, CmdResult};
use crate::storage::Store;

/// Lists every installed cursor pack.
#[tauri::command]
pub async fn list_packs(store: State<'_, Arc<Store>>) -> CmdResult<Vec<CursorPack>> {
    Ok(store.list_packs())
}

/// Returns a single installed cursor pack by id.
#[tauri::command]
pub async fn get_pack(store: State<'_, Arc<Store>>, id: String) -> CmdResult<CursorPack> {
    store
        .get_pack(&PackId(id))
        .ok_or_else(|| not_found_err("cursor pack not found"))
}

/// Lists every saved preset.
#[tauri::command]
pub async fn list_presets(store: State<'_, Arc<Store>>) -> CmdResult<Vec<CursorPreset>> {
    Ok(store.list_presets())
}

/// Returns a single preset by id.
#[tauri::command]
pub async fn get_preset(store: State<'_, Arc<Store>>, id: String) -> CmdResult<CursorPreset> {
    store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))
}

/// Returns the persisted application settings.
#[tauri::command]
pub async fn get_app_settings(store: State<'_, Arc<Store>>) -> CmdResult<AppSettings> {
    Ok(store.settings())
}

/// Persists a full settings document and returns the stored value.
#[tauri::command]
pub async fn update_app_settings(
    store: State<'_, Arc<Store>>,
    settings: AppSettings,
) -> CmdResult<AppSettings> {
    store.set_settings(&settings)?;
    Ok(settings)
}
