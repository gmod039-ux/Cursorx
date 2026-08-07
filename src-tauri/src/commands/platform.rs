use crate::domain::cursor::PlatformCapabilities;
use crate::platform::PlatformInfo;

/// Returns runtime OS information, including the platform's cursor
/// capabilities and any usage limitation.
#[tauri::command]
pub fn get_platform_info() -> PlatformInfo {
    PlatformInfo::current()
}

/// Returns the static cursor capabilities for the current platform, sourced
/// from the active provider.
#[tauri::command]
pub fn get_platform_capabilities() -> PlatformCapabilities {
    crate::platform::current_capabilities()
}
