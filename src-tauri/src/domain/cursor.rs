use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppErrorCode};

/// Identifier of a cursor slot within a platform's cursor scheme.
///
/// On Windows these correspond to the value names under
/// `HKCU\Control Panel\Cursors` (for example `Arrow`, `IBeam`, `Hand`,
/// `SizeNS`, `No`, …). The type is intentionally an unconstrained string so
/// that future platforms (or newly introduced system cursor slots) can be
/// represented without changing the interface.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CursorSlotId(pub String);

impl From<String> for CursorSlotId {
    fn from(s: String) -> Self {
        Self(s)
    }
}

impl From<&str> for CursorSlotId {
    fn from(s: &str) -> Self {
        Self(s.to_string())
    }
}

/// An entry in a cursor scheme: the resolved file for one slot.
///
/// `None` means "use the platform default for this slot".
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorSchemeEntry {
    pub slot: CursorSlotId,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<PathBuf>,
}

/// A complete cursor scheme: every recognised slot mapped to a file.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorScheme {
    pub entries: Vec<CursorSchemeEntry>,
}

impl CursorScheme {
    pub fn get(&self, slot: &CursorSlotId) -> Option<&Option<PathBuf>> {
        self.entries
            .iter()
            .find(|e| &e.slot == slot)
            .map(|e| &e.file)
    }
}

/// Static capabilities that a platform exposes to the cursor manager.
///
/// This is the stable, ABI-like contract consumed by the frontend and by
/// other modules to decide which actions are available.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformCapabilities {
    /// Whether the platform can globally replace the system cursor.
    pub supports_system_cursor: bool,
    /// Whether a `restore_defaults` path exists.
    pub supports_restore_defaults: bool,
    /// Whether cursor packs can be previewed.
    pub supports_preview: bool,
    /// Whether importing substitute cursor files is meaningful.
    pub supports_import: bool,
    /// Whether the platform offers presets that can be saved/restored.
    pub supports_presets: bool,
}

impl Default for PlatformCapabilities {
    fn default() -> Self {
        Self {
            supports_system_cursor: true,
            supports_restore_defaults: true,
            supports_preview: true,
            supports_import: true,
            supports_presets: true,
        }
    }
}

/// Guard used by providers that do not implement a mutating operation.
/// It turns the unsupported action into a typed `UnsupportedPlatform` error.
pub fn unsupported(operation: &str) -> AppError {
    AppError::new(
        AppErrorCode::UnsupportedPlatform,
        format!("{operation} is not supported on this platform"),
    )
}

/// Outcome of a mutating operation (apply / restore), reported to the UI.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplyReport {
    /// Id of the automatic backup taken before the change, if enabled.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub backup_id: Option<String>,
    /// Number of cursor slots that were written to the system.
    pub slots_changed: usize,
    /// The scheme that was applied (files resolved to absolute paths).
    pub scheme: CursorScheme,
}