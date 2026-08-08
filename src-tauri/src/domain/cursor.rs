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
    .with_hint("Open Settings → Platform for guidance on what this system can do.")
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

/// Content-based recognition of Windows cursor payloads.
///
/// - `.cur` / `.ico` start with an `ICONDIR` header: reserved `00 00`,
///   type `01` = icon or `02` = cursor.
/// - `.ani` is a `RIFF` container whose form type is `ACON`.
///
/// Consumed by the Windows provider (`#[cfg(windows)]`), hence unused on
/// other platforms.
#[allow(dead_code)]
pub(crate) fn is_cursor_payload(bytes: &[u8]) -> bool {
    if bytes.len() < 12 {
        return false;
    }
    if bytes[0] == 0 && bytes[1] == 0 && (bytes[2] == 1 || bytes[2] == 2) {
        return true;
    }
    is_animated_cursor(bytes)
}

/// Content-based detection of an animated (`.ani`) cursor.
///
/// An `.ani` is a `RIFF` container with the `ACON` form type (bytes 8..12).
/// This is platform-independent so the storage and platform layers share one
/// source of truth.
///
/// Consumed by the Windows provider (`#[cfg(windows)]`), hence unused on
/// other platforms.
#[allow(dead_code)]
pub(crate) fn is_animated_cursor(bytes: &[u8]) -> bool {
    bytes.len() >= 12 && bytes.starts_with(b"RIFF") && &bytes[8..12] == b"ACON"
}

#[cfg(test)]
mod tests {
    use super::{is_animated_cursor, is_cursor_payload};

    #[test]
    fn cur_payload_is_recognized() {
        let mut b = vec![0u8; 12];
        b[2] = 2; // ICONDIR type = cursor
        assert!(is_cursor_payload(&b));
        assert!(!is_animated_cursor(&b));
    }

    #[test]
    fn ico_payload_is_recognized() {
        let mut b = vec![0u8; 12];
        b[2] = 1; // ICONDIR type = icon
        assert!(is_cursor_payload(&b));
    }

    #[test]
    fn ani_payload_is_recognized_and_animated() {
        let b = b"RIFF\x0c\x00\x00\x00ACONfoobar";
        assert!(is_cursor_payload(b));
        assert!(is_animated_cursor(b));
    }

    #[test]
    fn ani_requires_full_acon_marker() {
        assert!(!is_animated_cursor(b"RIFF\x0c\x00\x00\x00ACOFfoobar"));
        assert!(!is_animated_cursor(b"RIFF\x0c\x00\x00\x00ACO"));
        assert!(!is_animated_cursor(b""));
        assert!(!is_animated_cursor(b"RIFF"));
    }

    #[test]
    fn garbage_is_rejected() {
        assert!(!is_cursor_payload(b"not a cursor at all"));
        assert!(!is_animated_cursor(b"not a cursor at all"));
    }
}

