//! macOS cursor provider.
//!
//! macOS exposes no public API to replace the *image* of the global system
//! cursor, so this provider drives the native CursorX overlay engine
//! (`native/macos_cursor.{h,m}`, referenced through a tiny C FFI). The engine
//! hides the real system cursor and renders the selected cursor PNG in a
//! transparent, click-through overlay window kept at the screen saver window
//! level, following the mouse across all spaces and displays. This makes a
//! scheme apply globally without requiring CursorX to be focused.
//!
//! `read_current_scheme` intentionally stays unsupported here: macOS provides
//! no readable global scheme, and the in-app scheme remains the source of
//! truth. The provider also exposes [`ACCESSIBILITY_URL`], a deep link to the
//! Accessibility pane where macOS cursor size and colour settings live.

use std::ffi::CString;
use std::path::Path;

use crate::domain::cursor::{unsupported, CursorScheme, PlatformCapabilities};
use crate::error::{AppError, AppErrorCode, CmdResult};
use crate::platform::provider::CursorProvider;

/// Deep link to the macOS Accessibility settings pane.
pub const ACCESSIBILITY_URL: &str =
    "x-apple.systempreferences:com.apple.Accessibility-Settings.extension";

/// FFI boundary for the native cursor-overlay engine. Only present on macOS;
/// see `Cargo.toml`/`build.rs` for the framed linking and flag setup.
#[cfg(target_os = "macos")]
mod overlay_sys {
    use std::ffi::c_char;

    extern "C" {
        pub fn cx_overlay_apply(
            png_path: *const c_char,
            hot_x: i32,
            hot_y: i32,
            size_pt: f64,
        ) -> i32;
        pub fn cx_overlay_restore() -> i32;
    }
}

/// macOS implementation of [`CursorProvider`].
///
/// Applying a scheme selects the primary cursor payload from the scheme (the
/// Windows `Arrow` slot when present, otherwise the first mapped file) and
/// hands it to the overlay engine, which auto-detects the hotspot and a sane
/// display size. The overlay is what users actually see instead of the system
/// arrow; every other slot in the scheme is simply not represented by the
/// macOS cursor — there is no equivalent per-state cursor to replace.
#[derive(Debug, Default)]
pub struct MacosProvider;

/// Slot names that represent the "normal select" cursor on Windows; the most
/// representative payload for a macOS overlay.
const PRIMARY_SLOTS: &[&str] = &["Arrow", "arrow", "Normal Select", "Normal"];

/// Picks the file that best represents the scheme on the overlay: the Arrow /
/// Normal Select slot if mapped, otherwise the first mapped cursor file.
fn primary_cursor_file(scheme: &CursorScheme) -> Option<&Path> {
    let first_file = scheme
        .entries
        .iter()
        .find_map(|e| e.file.as_deref());
    let preferred = scheme
        .entries
        .iter()
        .find(|e| {
            let slot = e.slot.0.as_str();
            primary_slot(slot)
        })
        .and_then(|e| e.file.as_deref());
    preferred.or(first_file)
}

fn primary_slot(slot: &str) -> bool {
    PRIMARY_SLOTS
        .iter()
        .any(|candidate| slot.eq_ignore_ascii_case(candidate))
}

impl CursorProvider for MacosProvider {
    fn capabilities(&self) -> PlatformCapabilities {
        PlatformCapabilities {
            supports_system_cursor: true,
            supports_restore_defaults: true,
            supports_preview: true,
            supports_import: true,
            supports_presets: true,
        }
    }

    fn read_current_scheme(&self) -> CmdResult<CursorScheme> {
        Err(unsupported("reading the system cursor scheme"))
    }

    fn apply_slot(&self, _slot: &str, _file: &Path) -> CmdResult<()> {
        Err(unsupported("applying a single cursor slot"))
    }

    fn apply_scheme(&self, scheme: &CursorScheme) -> CmdResult<()> {
        let file = primary_cursor_file(scheme)
            .ok_or_else(|| {
                AppError::new(
                    AppErrorCode::ApplyFailed,
                    "Cursor scheme contains no cursor file to display.",
                )
            })?
            .to_path_buf();
        if !file.exists() {
            return Err(
                AppError::new(
                    AppErrorCode::ApplyFailed,
                    "The selected cursor image does not exist on disk.",
                )
                .with_hint("Re-import the pack or reinstall it from CursorX Originals."),
            );
        }
        #[cfg(target_os = "macos")]
        {
            let path = CString::new(file.to_string_lossy().as_bytes()).map_err(|_| {
                AppError::new(AppErrorCode::InvalidArgument, "Cursor path contains NUL bytes.")
            })?;
            // The native engine auto-detects the hotspot (-1, -1) and picks a
            // sensible display size (0) from the image itself.
            let rc = unsafe {
                overlay_sys::cx_overlay_apply(path.as_ptr(), -1, -1, 0.0)
            };
            if rc != 0 {
                return Err(AppError::new(
                    AppErrorCode::ApplyFailed,
                    "The cursor overlay failed to start on macOS.",
                ));
            }
            Ok(())
        }
        #[cfg(not(target_os = "macos"))]
        {
            let _ = &file;
            Err(unsupported("applying a cursor"))
        }
    }

    fn restore_defaults(&self) -> CmdResult<()> {
        #[cfg(target_os = "macos")]
        {
            let rc = unsafe { overlay_sys::cx_overlay_restore() };
            if rc != 0 {
                return Err(AppError::new(
                    AppErrorCode::ApplyFailed,
                    "Failed to restore the macOS system cursor.",
                ));
            }
            Ok(())
        }
        #[cfg(not(target_os = "macos"))]
        {
            Err(unsupported("restoring the system cursor scheme"))
        }
    }
}