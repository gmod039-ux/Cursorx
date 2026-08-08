//! Per-profile progression data.
//!
//! Tracks how long CursorX has actually been running (wall-clock time) and how
//! many times it has been launched, scoped to the active profile just like
//! every other user document. The frontend derives ranks and playtime
//! achievements from `playtime_seconds`; the document itself stays
//! data-driven so requirements/designs can evolve without schema changes.

use serde::{Deserialize, Serialize};

/// Persisted progression snapshot for the active profile.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Progression {
    /// Total wall-clock seconds CursorX has been running for this profile.
    pub playtime_seconds: i64,
    /// Number of times the application has been launched for this profile.
    pub launches: i64,
    /// Epoch ms of the last playtime persistence.
    pub updated_at: i64,
}

impl Default for Progression {
    fn default() -> Self {
        Self {
            playtime_seconds: 0,
            launches: 0,
            updated_at: 0,
        }
    }
}
