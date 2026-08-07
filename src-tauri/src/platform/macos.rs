//! macOS cursor provider.
//!
//! macOS does not expose a public API for replacing the global system
//! cursor, so this provider intentionally does not mutate the OS. Instead
//! it reports the platform's true capabilities and, via
//! [`MacosProvider::accessibility_url`], hands users a deep link to the
//! Accessibility pane where macOS cursor size and colour settings live.

use std::path::Path;

use crate::domain::cursor::{
    unsupported, CursorScheme, PlatformCapabilities,
};
use crate::error::CmdResult;
use crate::platform::provider::CursorProvider;

/// Deep link to the macOS Accessibility settings pane.
const ACCESSIBILITY_URL: &str =
    "x-apple.systempreferences:com.apple.Accessibility-Settings.extension";

/// macOS implementation of [`CursorProvider`].
///
/// This provider exists so the rest of the application can treat macOS and
/// Windows identically through the [`CursorProvider`] interface. Mutating
/// methods intentionally return `UnsupportedPlatform` because the OS offers
/// no public cursor-replacement API.
#[derive(Debug, Default)]
pub struct MacosProvider;

impl MacosProvider {
    /// Returns the deep link that opens the macOS Accessibility pane.
    /// Intended for the frontend "Open macOS Accessibility settings"
    /// affordance.
    pub fn accessibility_url(&self) -> &'static str {
        ACCESSIBILITY_URL
    }
}

impl CursorProvider for MacosProvider {
    fn capabilities(&self) -> PlatformCapabilities {
        PlatformCapabilities {
            supports_system_cursor: false,
            supports_restore_defaults: false,
            supports_preview: true,
            supports_import: true,
            supports_presets: false,
        }
    }

    fn read_current_scheme(&self) -> CmdResult<CursorScheme> {
        Err(unsupported("reading the system cursor scheme"))
    }

    fn apply_slot(&self, _slot: &str, _file: &Path) -> CmdResult<()> {
        Err(unsupported("applying a cursor"))
    }

    fn apply_scheme(&self, _scheme: &CursorScheme) -> CmdResult<()> {
        Err(unsupported("applying a cursor scheme"))
    }

    fn restore_defaults(&self) -> CmdResult<()> {
        Err(unsupported("restoring the system cursor scheme"))
    }
}