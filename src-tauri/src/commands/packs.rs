use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

use tauri::State;

use crate::domain::now_ms;
use crate::domain::pack::{CursorPack, ImportOutcome, PackId, PackPreview, PreviewSlot};
use crate::error::{not_found_err, CmdResult};
use crate::storage::{packs, Store};

/// Returns a preview-ready view of a pack with resolved absolute file paths.
#[tauri::command]
pub async fn get_pack_preview(store: State<'_, Arc<Store>>, id: String) -> CmdResult<PackPreview> {
    let pack_id = PackId(id);
    let pack = store
        .get_pack(&pack_id)
        .ok_or_else(|| not_found_err("cursor pack not found"))?;

    let mut slots = Vec::with_capacity(pack.scheme.entries.len());
    for entry in &pack.scheme.entries {
        let resolved = entry
            .file
            .as_ref()
            .map(|f| store.resolve_pack_file(&pack, f));
        let (file, name, size) = match &resolved {
            Some(p) if p.exists() => {
                let name = p
                    .file_name()
                    .map(|s| s.to_string_lossy().into_owned())
                    .unwrap_or_default();
                let size = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
                (Some(p.to_string_lossy().into_owned()), name, size)
            }
            _ => (None, String::new(), 0),
        };
        slots.push(PreviewSlot {
            slot: entry.slot.0.clone(),
            file,
            name,
            size,
        });
    }

    Ok(PackPreview {
        id: pack.id.0.clone(),
        name: pack.name.clone(),
        version: pack.version.clone(),
        description: pack.description.clone(),
        slots,
    })
}

/// Imports a cursor pack from an unpacked folder, validating and copying
/// its cursor files, then installing it as a new pack.
#[tauri::command]
pub async fn install_pack_from_folder(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<ImportOutcome> {
    packs::import_from_folder(&store, &PathBuf::from(path))
}

/// Imports a cursor pack from a ZIP archive, validating and copying its
/// cursor files, then installing it as a new pack.
#[tauri::command]
pub async fn install_pack_from_zip(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<ImportOutcome> {
    packs::import_from_zip(&store, &PathBuf::from(path))
}

/// Permanently removes an installed pack (index entry and cursor files).
#[tauri::command]
pub async fn delete_pack(store: State<'_, Arc<Store>>, id: String) -> CmdResult<()> {
    store.remove_pack(&PackId(id))?;
    Ok(())
}

/// Toggles the favorite flag of an installed pack.
#[tauri::command]
pub async fn toggle_pack_favorite(
    store: State<'_, Arc<Store>>,
    id: String,
) -> CmdResult<CursorPack> {
    let pack_id = PackId(id);
    let mut pack = store
        .get_pack(&pack_id)
        .ok_or_else(|| not_found_err("cursor pack not found"))?;
    pack.favorite = !pack.favorite;
    pack.updated_at = now_ms();
    store.upsert_pack(&pack)?;
    Ok(pack)
}

/// Marks a pack as just used (feeds the "recent packs" surface).
#[tauri::command]
pub async fn touch_pack_used(store: State<'_, Arc<Store>>, id: String) -> CmdResult<CursorPack> {
    let pack_id = PackId(id);
    let mut pack = store
        .get_pack(&pack_id)
        .ok_or_else(|| not_found_err("cursor pack not found"))?;
    pack.last_used_at = Some(now_ms());
    pack.updated_at = now_ms();
    store.upsert_pack(&pack)?;
    Ok(pack)
}
