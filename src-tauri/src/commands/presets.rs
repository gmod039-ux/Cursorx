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
use crate::error::{not_found_err, AppError, AppErrorCode, CmdResult};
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
pub async fn apply_preset(store: State<'_, Arc<Store>>, id: String) -> CmdResult<ApplyReport> {
    let preset = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    let sanitized = sanitize_scheme(&preset.scheme);
    let report = apply_with_backup(&store, sanitized, "apply preset", None)?;

    // Record usage so the UI can surface "recently used" presets.
    let mut preset = preset;
    preset.last_used_at = Some(now_ms());
    store.upsert_preset(&preset)?;
    Ok(report)
}

/// Duplicates a preset as a copy named "<name> (copy)".
#[tauri::command]
pub async fn duplicate_preset(store: State<'_, Arc<Store>>, id: String) -> CmdResult<CursorPreset> {
    let source = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    let name = unique_copy_name(&store, &source.name);
    let now = now_ms();
    let preset = CursorPreset {
        id: Uuid::new_v4().to_string(),
        name,
        created_at: now,
        updated_at: now,
        scheme: source.scheme,
        favorite: false,
        last_used_at: None,
    };
    store.upsert_preset(&preset)?;
    Ok(preset)
}

/// Toggles the favorite flag of a preset.
#[tauri::command]
pub async fn toggle_preset_favorite(
    store: State<'_, Arc<Store>>,
    id: String,
) -> CmdResult<CursorPreset> {
    let mut preset = store
        .get_preset(&id)
        .ok_or_else(|| not_found_err("preset not found"))?;
    preset.favorite = !preset.favorite;
    preset.updated_at = now_ms();
    store.upsert_preset(&preset)?;
    Ok(preset)
}

/// Builds a "name (copy)", "name (copy 2)", … that does not collide.
fn unique_copy_name(store: &Store, base: &str) -> String {
    let existing: Vec<String> = store
        .list_presets()
        .iter()
        .map(|p| p.name.clone())
        .collect();
    for i in 1.. {
        let candidate = if i == 1 {
            format!("{base} (copy)")
        } else {
            format!("{base} (copy {i})")
        };
        if !existing.iter().any(|n| n.eq_ignore_ascii_case(&candidate)) {
            return candidate;
        }
    }
    unreachable!("loop always returns")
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
        favorite: false,
        last_used_at: None,
    };
    store.upsert_preset(&preset)?;
    Ok(preset)
}

/// Returns the trimmed preset name, rejecting empties and duplicates.
fn validate_preset_name(store: &Store, name: &str, exclude_id: Option<&str>) -> CmdResult<String> {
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
