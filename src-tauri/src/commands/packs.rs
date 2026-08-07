use std::path::PathBuf;
use std::sync::Arc;

use tauri::State;

use crate::domain::pack::{CursorPack, PackId};
use crate::error::CmdResult;
use crate::storage::{Store, packs};

/// Imports a cursor pack from an unpacked folder, validating and copying
/// its cursor files, then installing it as a new pack.
#[tauri::command]
pub async fn install_pack_from_folder(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<CursorPack> {
    packs::import_from_folder(&store, &PathBuf::from(path))
}

/// Imports a cursor pack from a ZIP archive, validating and copying its
/// cursor files, then installing it as a new pack.
#[tauri::command]
pub async fn install_pack_from_zip(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<CursorPack> {
    packs::import_from_zip(&store, &PathBuf::from(path))
}

/// Permanently removes an installed pack (index entry and cursor files).
#[tauri::command]
pub async fn delete_pack(store: State<'_, Arc<Store>>, id: String) -> CmdResult<()> {
    store.remove_pack(&PackId(id))?;
    Ok(())
}
