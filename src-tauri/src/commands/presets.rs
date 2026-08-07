//! Preset commands: create, rename, apply, delete, and file import/export.

use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

use tauri::State;
use uuid::Uuid;

use crate::commands::apply::{apply_with_backup, sanitize_scheme};
use crate::domain::cursor::{ApplyReport, CursorScheme};
use crate::domain::now_ms;
use crate::domain::pack::PackId;
use crate::domain::preset::CursorPreset;
use crate::error::{AppError, AppErrorCode, not_found_err, CmdResult};
use crate::platform;
use crate::storage::Store;

/// Creates a preset from the currently active system scheme.
///
/// Only meaningful on platforms that expose a readable global scheme.
#[tauri::command]
pub async fn create_preset_from_current(
    store: State<'_, Arc<Store>>,
    name: String,
) -> CmdResult<CursorPreset> {
    let current = platform::current_provider().read_current_scheme()?;
    create_preset_with_scheme(&store, name, current)
}

/// Creates a preset from an installed pack's scheme (resolved to absolute
/// paths), so presets can be captured on any platform.
#[tauri::command]
pub async fn create_preset_from_pack(
    store: State<'_, Arc<Store>>,
    name: String,
    pack_id: String,
) -> CmdResult<CursorPreset> {
    let pack = store
        .get_pack(&PackId(pack_id))
        .ok_or_else(|| not_found_err("cursor pack not found"))?;
    let scheme = crate::storage::packs::resolve_scheme(&store, &pack);
    create_preset_with_scheme(&store, name, scheme)
}

/// Renames a preset.
#[tauri::command]
pub async fn update_preset_name(
    store: State<'_, Arc<Store>>,
    id: String,
    name: String,
) -> CmdResult<CursorPreset> {
    let name = validate_preset_name(&store, &name, Some(&id))?;
    let mut preset = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    preset.name = name;
    preset.updated_at = now_ms();
    store.upsert_preset(&preset)?;
    Ok(preset)
}

/// Deletes a preset.
#[tauri::command]
pub async fn delete_preset(store: State<'_, Arc<Store>>, id: String) -> CmdResult<()> {
    store.remove_preset(&id)?;
    Ok(())
}

/// Applies a preset to the system (backup-first).
#[tauri::command]
pub async fn apply_preset(
    store: State<'_, Arc<Store>>,
    id: String,
) -> CmdResult<ApplyReport> {
    let preset = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    let sanitized = sanitize_scheme(&preset.scheme);
    apply_with_backup(&store, sanitized, "apply preset", None)
}

/// Exports a preset as a JSON document to the given file path.
#[tauri::command]
pub async fn export_preset_to_file(
    store: State<'_, Arc<Store>>,
    id: String,
    path: String,
) -> CmdResult<()> {
    let preset = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    let json = serde_json::to_string_pretty(&preset).map_err(AppError::from)?;
    fs::write(PathBuf::from(path), format!("{json}\n")).map_err(AppError::from)
}

/// Imports a preset from a JSON document on disk, making ids and names unique.
#[tauri::command]
pub async fn import_preset_from_file(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<CursorPreset> {
    let raw = fs::read_to_string(PathBuf::from(path)).map_err(AppError::from)?;
    let mut preset: CursorPreset = serde_json::from_str(&raw).map_err(AppError::from)?;

    if store.get_preset(&preset.id).is_some() {
        preset.id = Uuid::new_v4().to_string();
    }
    if store
        .list_presets()
        .iter()
        .any(|p| p.name.eq_ignore_ascii_case(&preset.name))
    {
        preset.name = format!("{} (imported)", preset.name);
    }
    preset.updated_at = now_ms();

    store.upsert_preset(&preset)?;
    Ok(preset)
}

fn create_preset_with_scheme(
    store: &Store,
    name: String,
    scheme: CursorScheme,
) -> CmdResult<CursorPreset> {
    let name = validate_preset_name(store, &name, None)?;
    let now = now_ms();
    let preset = CursorPreset {
        id: Uuid::new_v4().to_string(),
        name,
        created_at: now,
        updated_at: now,
        scheme,
    };
    store.upsert_preset(&preset)?;
    Ok(preset)
}

/// Returns the trimmed preset name, rejecting empties and duplicates.
fn validate_preset_name(
    store: &Store,
    name: &str,
    exclude_id: Option<&str>,
) -> CmdResult<String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "preset name is required",
        ));
    }
    let duplicate = store
        .list_presets()
        .iter()
        .any(|p| Some(p.id.as_str()) != exclude_id && p.name.eq_ignore_ascii_case(&name));
    if duplicate {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "a preset with this name already exists",
        ));
    }
    Ok(name)
}
