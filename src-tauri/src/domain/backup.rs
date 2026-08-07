//! Automatic scheme backup model.
//!
//! Before every mutating operation CursorX snapshots the currently active
//! scheme into the backups directory, so any change can be reverted. A backup
//! is a standalone JSON document stored under `<root>/backups/`.

use serde::{Deserialize, Serialize};

use crate::domain::cursor::CursorScheme;

/// A single scheme snapshot.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupRecord {
    pub id: String,
    /// Unix timestamp (milliseconds) when the snapshot was taken.
    pub created_at: i64,
    /// Human-readable reason, e.g. "before apply".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
    /// The scheme that was active at snapshot time (absolute paths).
    pub scheme: CursorScheme,
}
