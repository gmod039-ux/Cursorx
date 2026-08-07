//! Scheme backup repository.
//!
//! Backups are one JSON document per snapshot, named `backup-<id>.json`
//! under the store's backups directory.

use std::cmp::Reverse;
use std::fs;
use std::path::PathBuf;

use uuid::Uuid;

use crate::domain::backup::BackupRecord;
use crate::domain::cursor::CursorScheme;
use crate::domain::now_ms;
use crate::error::{not_found_err, AppError, CmdResult};
use crate::storage::store::write_json_atomic;
use crate::storage::Store;

fn backup_path(store: &Store, id: &str) -> PathBuf {
    store.backups_dir().join(format!("backup-{id}.json"))
}

/// Snapshots `scheme` into the backups directory.
pub fn create_backup(
    store: &Store,
    scheme: &CursorScheme,
    reason: &str,
) -> CmdResult<BackupRecord> {
    let record = BackupRecord {
        id: Uuid::new_v4().to_string(),
        created_at: now_ms(),
        reason: Some(reason.to_string()),
        scheme: scheme.clone(),
    };
    write_json_atomic(&backup_path(store, &record.id), &record)?;
    Ok(record)
}

/// Lists all backups, newest first.
pub fn list_backups(store: &Store) -> CmdResult<Vec<BackupRecord>> {
    let dir = store.backups_dir();
    let mut records = Vec::new();
    for entry in fs::read_dir(dir).map_err(AppError::from)? {
        let entry = entry.map_err(AppError::from)?;
        if entry.file_type().map(|t| t.is_file()).unwrap_or(false)
            && entry
                .path()
                .extension()
                .map(|e| e == "json")
                .unwrap_or(false)
        {
            if let Ok(raw) = fs::read_to_string(entry.path()) {
                if let Ok(record) = serde_json::from_str::<BackupRecord>(&raw) {
                    records.push(record);
                }
            }
        }
    }
    records.sort_by_key(|r| Reverse(r.created_at));
    Ok(records)
}

/// Reads a single backup by id.
pub fn read_backup(store: &Store, id: &str) -> CmdResult<BackupRecord> {
    let path = backup_path(store, id);
    if !path.exists() {
        return Err(not_found_err("backup not found"));
    }
    let raw = fs::read_to_string(&path).map_err(AppError::from)?;
    serde_json::from_str(&raw).map_err(AppError::from)
}

/// Deletes a single backup by id.
pub fn delete_backup(store: &Store, id: &str) -> CmdResult<()> {
    let path = backup_path(store, id);
    if !path.exists() {
        return Err(not_found_err("backup not found"));
    }
    fs::remove_file(&path).map_err(AppError::from)
}

/// Prunes the backup set so only the `keep` most recent remain.
pub fn prune(store: &Store, keep: i32) -> CmdResult<()> {
    let mut records = list_backups(store)?;
    records.sort_by_key(|r| Reverse(r.created_at));
    let keep = keep.max(1) as usize;
    for record in records.into_iter().skip(keep) {
        let _ = fs::remove_file(backup_path(store, &record.id));
    }
    Ok(())
}
