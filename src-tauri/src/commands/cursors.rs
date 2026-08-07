use crate::domain::cursor::CursorScheme;
use crate::error::CmdResult;
use crate::platform;

/// Reads the currently active system cursor scheme via the platform
/// provider. On platforms without a global cursor this returns a typed
/// `UnsupportedPlatform` error.
#[tauri::command]
pub fn read_current_scheme() -> CmdResult<CursorScheme> {
    platform::current_provider().read_current_scheme()
}
