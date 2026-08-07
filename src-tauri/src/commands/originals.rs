//! Commands for installing the built-in "CursorX Originals" collection.

use std::collections::HashMap;
use std::sync::Arc;

use tauri::State;

use crate::domain::original::OriginalMeta;
use crate::domain::pack::ImportOutcome;
use crate::error::CmdResult;
use crate::storage::{packs, Store};

/// Installs a built-in "CursorX Originals" pack from generated cursor files.
///
/// The frontend rasterizes the design art to `.cur` payloads and sends the
/// `slot → bytes` map alongside its metadata. The pack is installed through
/// the same storage pipeline as imported packs, so apply, preview, presets,
/// favorites, and backups all work on it unchanged.
#[tauri::command]
pub async fn install_original_pack(
    store: State<'_, Arc<Store>>,
    origin: OriginalMeta,
    files: HashMap<String, Vec<u8>>,
) -> CmdResult<ImportOutcome> {
    packs::install_original(&store, &origin, &files)
}
