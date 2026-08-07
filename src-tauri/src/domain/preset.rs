//! Saved cursor preset model.
//!
//! A preset is a user-named snapshot of a complete cursor scheme that can be
//! restored at any time. Unlike packs, preset entries reference absolute
//! paths (they may point at files inside any installed pack).

use serde::{Deserialize, Serialize};

use crate::domain::cursor::CursorScheme;

/// A saved cursor scheme snapshot.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorPreset {
    pub id: String,
    pub name: String,
    /// Unix timestamp (milliseconds) of creation.
    pub created_at: i64,
    /// Unix timestamp (milliseconds) of the last update.
    pub updated_at: i64,
    pub scheme: CursorScheme,
    /// Whether the user bookmarked the preset in the UI.
    #[serde(default)]
    pub favorite: bool,
    /// Unix timestamp (milliseconds) when the preset was last applied, if ever.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_used_at: Option<i64>,
}
