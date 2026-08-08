//! Mutating commands: applying schemes, restoring defaults, and backups.

use std::path::Path;
use std::sync::Arc;

use tauri::State;

use crate::domain::backup::BackupRecord;
use crate::domain::cursor::{ApplyReport, CursorScheme};
use crate::domain::pack::PackId;
use crate::error::{not_found_err, AppError, AppErrorCode, CmdResult};
use crate::platform;
use crate::storage::{backups, Store};

/// Applies an installed cursor pack to the system.
///
/// Before applying, the current scheme is snapshotted (when backups are
/// enabled). The pack's scheme is resolved to absolute file paths and the
/// active pack id is recorded in settings.
#[tauri::command]
pub async fn apply_pack(store: State<'_, Arc<Store>>, id: String) -> CmdResult<ApplyReport> {
    apply_pack_by_id(&store, &id)
}

/// Applies an installed pack by id. Shared by the IPC command and the tray
/// menu ("Apply last used cursor pack").
pub(crate) fn apply_pack_by_id(store: &Store, id: &str) -> CmdResult<ApplyReport> {
    let pack_id = PackId(id.to_string());
    let pack = store
        .get_pack(&pack_id)
        .ok_or_else(|| not_found_err("cursor pack not found"))?;
    let resolved = crate::storage::packs::resolve_scheme(store, &pack);
    // A scheme that resolves to zero cursor files must never reach the native
    // apply path: applying it would blank every cursor slot and then the shell
    // reload would fail with a confusing "Windows error 0". Fail early with a
    // useful message instead.
    if resolved.entries.iter().all(|e| e.file.is_none()) {
        return Err(
            AppError::new(
                AppErrorCode::ApplyFailed,
                "Cursor scheme is incomplete or contains no valid cursor files.",
            )
            .with_hint("Re-import the pack or reinstall it from CursorX Originals."),
        );
    }
    let report = apply_with_backup(store, resolved, "apply pack", Some(pack_id.0.clone()))?;

    // Record usage so the UI can surface "recently used" packs.
    let mut pack = pack;
    pack.last_used_at = Some(crate::domain::now_ms());
    store.upsert_pack(&pack)?;
    Ok(report)
}

/// Restores the platform's built-in default cursors.
#[tauri::command]
pub async fn restore_defaults(store: State<'_, Arc<Store>>) -> CmdResult<ApplyReport> {
    restore_defaults_internal(&store)
}

/// Shared by the IPC command and the tray menu ("Restore default cursors").
pub(crate) fn restore_defaults_internal(store: &Store) -> CmdResult<ApplyReport> {
    let provider = platform::current_provider();
    let settings = store.settings();
    let mut backup_id = None;
    if settings.backup_enabled {
        if let Ok(current) = provider.read_current_scheme() {
            let record = backups::create_backup(store, &current, "restore defaults")?;
            backup_id = Some(record.id);
        }
    }
    provider.restore_defaults()?;

    let mut settings = settings;
    settings.last_active_pack_id = None;
    store.set_settings(&settings)?;
    if settings.backup_enabled {
        backups::prune(store, settings.backups_keep)?;
    }
    Ok(ApplyReport {
        backup_id,
        slots_changed: 0,
        scheme: CursorScheme::default(),
    })
}

/// Lists every automatic scheme backup, newest first.
#[tauri::command]
pub async fn list_backups(store: State<'_, Arc<Store>>) -> CmdResult<Vec<BackupRecord>> {
    backups::list_backups(&store)
}

/// Restores a previously saved backup, re-snapshotting the current scheme
/// first (when backups are enabled).
#[tauri::command]
pub async fn restore_backup(store: State<'_, Arc<Store>>, id: String) -> CmdResult<ApplyReport> {
    let record = backups::read_backup(&store, &id)?;
    let sanitized = sanitize_scheme(&record.scheme);
    let report = apply_with_backup(&store, sanitized, "restore backup", None)?;
    Ok(report)
}

/// Permanently deletes a backup snapshot.
#[tauri::command]
pub async fn delete_backup(store: State<'_, Arc<Store>>, id: String) -> CmdResult<()> {
    backups::delete_backup(&store, &id)
}

/// Applies `scheme` to the system, snapshotting the current scheme first
/// when backups are enabled, and records/clears the active pack id.
pub(crate) fn apply_with_backup(
    store: &Store,
    scheme: CursorScheme,
    reason: &str,
    active_pack_id: Option<String>,
) -> CmdResult<ApplyReport> {
    let provider = platform::current_provider();
    let settings = store.settings();
    let mut backup_id = None;
    if settings.backup_enabled {
        if let Ok(current) = provider.read_current_scheme() {
            let record = backups::create_backup(store, &current, reason)?;
            backup_id = Some(record.id);
        }
    }

    let slots_changed = scheme.entries.iter().filter(|e| e.file.is_some()).count();
    provider.apply_scheme(&scheme)?;

    let mut settings = settings;
    settings.last_active_pack_id = active_pack_id;
    store.set_settings(&settings)?;
    if settings.backup_enabled {
        backups::prune(store, settings.backups_keep)?;
    }

    Ok(ApplyReport {
        backup_id,
        slots_changed,
        scheme,
    })
}

/// Removes entries whose referenced file no longer exists, so restoring a
/// backup never writes dead paths.
pub(crate) fn sanitize_scheme(scheme: &CursorScheme) -> CursorScheme {
    let entries = scheme
        .entries
        .iter()
        .filter(|e| e.file.as_ref().map(|f| file_exists(f)).unwrap_or(true))
        .cloned()
        .collect();
    CursorScheme { entries }
}

fn file_exists(path: &Path) -> bool {
    path.exists()
}
