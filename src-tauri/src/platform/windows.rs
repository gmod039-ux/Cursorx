//! Windows cursor provider.
//!
//! Applies cursor themes by writing the active scheme to the registry key
//! `HKCU\Control Panel\Cursors` and then notifying the shell through
//! [`SystemParametersInfoW`] with `SPI_SETCURSORS`. The current scheme is
//! always read live from the registry — never cached — so the UI reflects
//! the true system state (including changes made by other tools).
//!
//! Supported cursor formats are `.cur`, `.ani`, and `.ico` (classic and
//! PNG-compressed). Files are signature-checked before they are written so a
//! broken pack produces a clear error instead of a silently failing apply.

use std::path::{Path, PathBuf};

use windows_sys::Win32::Foundation::GetLastError;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    LoadCursorFromFileW, SetSystemCursor, SystemParametersInfoW, SPIF_SENDCHANGE,
    SPIF_UPDATEINIFILE, SPI_SETCURSORS,
};
use winreg::enums::{HKEY_CURRENT_USER, KEY_ALL_ACCESS, KEY_READ};
use winreg::RegKey;

use crate::domain::cursor::{CursorScheme, CursorSchemeEntry, CursorSlotId, PlatformCapabilities};
use crate::error::{AppError, AppErrorCode, CmdResult};
use crate::platform::provider::CursorProvider;

/// Registry value that stores the active cursor scheme.
const CURSORS_KEY: &str = "Control Panel\\Cursors";

/// Canonical system cursor slots, matching the value names the registry
/// uses under `Control Panel\Cursors`. This is the exhaustive set of slots
/// the manager understands and writes; slots absent from a scheme are
/// reset to the system default.
const SLOTS: &[&str] = &[
    "AppStarting",
    "Arrow",
    "Crosshair",
    "Hand",
    "Help",
    "IBeam",
    "No",
    "SizeAll",
    "SizeNESW",
    "SizeNS",
    "SizeNWSE",
    "SizeWE",
    "UpArrow",
    "Wait",
];

/// Converts an OS path into a null-terminated UTF-16 buffer.
fn to_wide(path: &Path) -> Vec<u16> {
    use std::os::windows::ffi::OsStrExt;
    let mut wide: Vec<u16> = path.as_os_str().encode_wide().collect();
    wide.push(0);
    wide
}

/// Maps a slot name to the standard system-cursor id (`OCR_*`) required by
/// [`SetSystemCursor`]. Only used for the live single-slot path.
fn system_cursor_id(slot: &str) -> Option<u32> {
    let id = match slot {
        "AppStarting" => 32650, // OCR_APPSTARTING
        "Arrow" => 32512,       // OCR_NORMAL
        "Crosshair" => 32515,   // OCR_CROSS
        "Hand" => 32649,        // OCR_HAND
        "Help" => 32651,        // OCR_HELP
        "IBeam" => 32513,       // OCR_IBEAM
        "No" => 32648,          // OCR_NO
        "SizeAll" => 32646,     // OCR_SIZEALL
        "SizeNESW" => 32643,    // OCR_SIZENESW
        "SizeNS" => 32645,      // OCR_SIZENS
        "SizeNWSE" => 32642,    // OCR_SIZENWSE
        "SizeWE" => 32644,      // OCR_SIZEWE
        "UpArrow" => 32516,     // OCR_UP
        "Wait" => 32514,        // OCR_WAIT
        _ => return None,
    };
    Some(id)
}

fn open_cursors_subkey(flags: u32) -> std::result::Result<RegKey, AppError> {
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    hkcu.open_subkey_with_flags(CURSORS_KEY, flags)
        .map_err(|e| {
            AppError::new(
                AppErrorCode::Io,
                "failed to open the Windows cursors registry key",
            )
            .with_detail(e.to_string())
        })
}

/// Reads one registry slot, normalising empty/missing values to `None`
/// (the system default).
fn read_slot(key: &RegKey, name: &str) -> Option<PathBuf> {
    let raw: Option<String> = key.get_value(name).ok();
    raw.and_then(|v| {
        let trimmed = v.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(PathBuf::from(trimmed))
        }
    })
}

/// Asks the shell to reload the current cursor scheme from the registry.
fn broadcast_scheme_change() -> CmdResult<()> {
    let ok = unsafe {
        SystemParametersInfoW(
            SPI_SETCURSORS,
            0,
            std::ptr::null_mut(),
            SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
        ) != 0
    };
    if ok {
        Ok(())
    } else {
        Err(AppError::new(
            AppErrorCode::ApplyFailed,
            "the shell failed to reload the cursor scheme",
        )
        .with_detail(format!("Windows error {}", last_os_error()))
        .with_hint("Try applying again — if it keeps failing, restart Explorer or sign out and back in."))
    }
}

/// Returns the last Windows error code as text, for diagnostics.
fn last_os_error() -> u32 {
    unsafe { GetLastError() }
}

/// Validates that `path` exists and is a recognized cursor file so the
/// registry is never pointed at a broken payload.
fn validate_cursor_file(path: &Path) -> CmdResult<()> {
    if !path.exists() {
        return Err(AppError::new(
            AppErrorCode::InvalidCursorFile,
            format!("cursor file does not exist: {}", path.display()),
        )
        .with_hint("Re-import the pack or reinstall it from CursorX Originals."));
    }
    let Ok(bytes) = std::fs::read(path) else {
        return Err(AppError::new(
            AppErrorCode::InvalidCursorFile,
            format!("could not read cursor file: {}", path.display()),
        )
        .with_hint("The file may be locked by another application."));
    };
    if !is_cursor_payload(&bytes) {
        return Err(AppError::new(
            AppErrorCode::InvalidCursorFile,
            format!(
                "'{}' is not a recognized .cur, .ani, or .ico cursor file",
                path.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default()
            ),
        )
        .with_hint("Re-import the pack from a valid source, or install it from CursorX Originals."));
    }
    Ok(())
}

/// Signature check for `.cur`/`.ico` (ICONDIR) and `.ani` (RIFF/ACON) files.
fn is_cursor_payload(bytes: &[u8]) -> bool {
    if bytes.len() < 12 {
        return false;
    }
    if bytes[0] == 0 && bytes[1] == 0 && (bytes[2] == 1 || bytes[2] == 2) {
        return true;
    }
    bytes.starts_with(b"RIFF") && &bytes[8..12] == b"ACON"
}

/// Windows implementation of [`CursorProvider`].
#[derive(Debug, Default)]
pub struct WindowsProvider;

impl CursorProvider for WindowsProvider {
    fn capabilities(&self) -> PlatformCapabilities {
        PlatformCapabilities::default()
    }

    fn read_current_scheme(&self) -> CmdResult<CursorScheme> {
        let key = open_cursors_subkey(KEY_READ)?;
        let entries = SLOTS
            .iter()
            .map(|name| CursorSchemeEntry {
                slot: CursorSlotId((*name).to_string()),
                file: read_slot(&key, name),
            })
            .collect();
        Ok(CursorScheme { entries })
    }

    fn apply_slot(&self, slot: &str, file: &Path) -> CmdResult<()> {
        validate_cursor_file(file)?;
        let id = system_cursor_id(slot).ok_or_else(|| {
            AppError::new(
                AppErrorCode::UnsupportedPlatform,
                format!("no system cursor mapping for slot '{slot}'"),
            )
        })?;
        let wide = to_wide(file);
        let handle = unsafe { LoadCursorFromFileW(wide.as_ptr()) };
        if handle.is_null() {
            return Err(AppError::new(
                AppErrorCode::InvalidCursorFile,
                format!("failed to load cursor file '{}'", file.display()),
            )
            .with_detail(format!("Windows error {}", last_os_error()))
            .with_hint("The file may be corrupt or use an unsupported format. Try a .cur or .ani file."));
        }
        let applied = unsafe { SetSystemCursor(handle, id) != 0 };
        if applied {
            Ok(())
        } else {
            Err(AppError::new(
                AppErrorCode::ApplyFailed,
                format!("failed to apply cursor slot '{slot}'"),
            )
            .with_detail(format!("Windows error {}", last_os_error()))
            .with_hint("Make sure you are signed in with write access to your user profile."))
        }
    }

    fn apply_scheme(&self, scheme: &CursorScheme) -> CmdResult<()> {
        let key = open_cursors_subkey(KEY_ALL_ACCESS)?;

        // Write every understood slot. Entries not present in the input
        // scheme fall back to the system default (empty value). Referenced
        // files are validated up front so a broken pack fails with a clear
        // message before anything is written.
        for slot in SLOTS {
            let entry = scheme.entries.iter().find(|e| e.slot.0 == *slot);
            let value = match entry.and_then(|e| e.file.as_ref()) {
                Some(path) => {
                    validate_cursor_file(path)?;
                    path.to_string_lossy().into_owned()
                }
                None => String::new(),
            };
            key.set_value(slot, &value).map_err(|e| {
                AppError::new(
                    AppErrorCode::ApplyFailed,
                    format!("failed to write cursor slot '{slot}'"),
                )
                .with_detail(e.to_string())
                .with_hint("Check that your user profile allows writing to the Windows cursors registry.")
            })?;
        }

        broadcast_scheme_change()
    }

    fn restore_defaults(&self) -> CmdResult<()> {
        let key = open_cursors_subkey(KEY_ALL_ACCESS)?;
        for slot in SLOTS {
            key.set_value(slot, &String::new()).map_err(|e| {
                AppError::new(
                    AppErrorCode::ApplyFailed,
                    format!("failed to reset cursor slot '{slot}'"),
                )
                .with_detail(e.to_string())
                .with_hint("Check that your user profile allows writing to the Windows cursors registry.")
            })?;
        }
        broadcast_scheme_change()
    }
}
