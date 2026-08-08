//! Progression commands: playtime and launch activity for the active profile.

use std::sync::Arc;

use tauri::State;

use crate::domain::progression::Progression;
use crate::error::CmdResult;
use crate::storage::Store;

/// Returns the active profile's progression snapshot (playtime + launches).
/// The data is scoped exactly like settings/packs, so guests and each Google
/// account track independent progress.
#[tauri::command]
pub async fn get_progression(store: State<'_, Arc<Store>>) -> CmdResult<Progression> {
    Ok(store.progression())
}
