//! Installed cursor pack model.
//!
//! A pack is a self-contained collection of cursor files plus the scheme
//! mapping each system slot to one of those files. Packs are persisted by
//! the storage layer; the files live under the app data directory so a pack
//! survives as long as its directory exists.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::domain::cursor::CursorScheme;

/// Stable identifier of an installed pack.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct PackId(pub String);

impl From<&str> for PackId {
    fn from(s: &str) -> Self {
        Self(s.to_string())
    }
}

/// Where the pack originally came from. Kept for provenance and to let the
/// user re-run an import or inspect the source.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind", content = "path")]
pub enum PackSource {
    /// Imported from an unpacked folder on disk.
    Folder(PathBuf),
    /// Imported from a ZIP archive on disk.
    Archive(PathBuf),
}

/// A single installed cursor pack.
///
/// Scheme file paths are stored **relative to the pack directory** so the
/// on-disk index stays portable. The storage layer resolves them to absolute
/// paths when reading payload files for apply or preview.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorPack {
    pub id: PackId,
    pub name: String,
    pub version: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    /// Unix timestamp (milliseconds) when the pack was installed.
    pub installed_at: i64,
    /// Unix timestamp (milliseconds) of the last modification.
    pub updated_at: i64,
    pub source: PackSource,
    /// Slot → file mapping, files relative to the pack directory.
    pub scheme: CursorScheme,
}
