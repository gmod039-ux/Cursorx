//! Launch-at-sign-in integration.
//!
//! macOS: writes/removes a LaunchAgent plist under `~/Library/LaunchAgents`.
//! Windows: writes/removes the `HKCU\...\Run` registry value. Linux is
//! intentionally unsupported for now.

use crate::error::{AppError, AppErrorCode, CmdResult};

/// Enables or disables launching CursorX at sign-in.
pub fn set_autostart(enabled: bool) -> CmdResult<()> {
    #[cfg(target_os = "macos")]
    {
        set_macos_autostart(enabled)
    }
    #[cfg(target_os = "windows")]
    {
        set_windows_autostart(enabled)
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        let _ = enabled;
        Err(AppError::new(
            AppErrorCode::UnsupportedPlatform,
            "auto-start is not supported on this platform",
        ))
    }
}

#[cfg(target_os = "macos")]
fn set_macos_autostart(enabled: bool) -> CmdResult<()> {
    use std::fs;
    use std::path::PathBuf;

    let home = std::env::var("HOME")
        .map_err(|_| AppError::new(AppErrorCode::Io, "HOME environment variable is not set"))?;
    let dir = PathBuf::from(home).join("Library").join("LaunchAgents");
    let plist = dir.join("com.cursorx.app.plist");

    if !enabled {
        if plist.exists() {
            fs::remove_file(&plist).map_err(AppError::from)?;
        }
        return Ok(());
    }

    fs::create_dir_all(&dir).map_err(AppError::from)?;
    let exe = std::env::current_exe().map_err(AppError::from)?;
    let body = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.cursorx.app</string>
    <key>ProgramArguments</key>
    <array>
        <string>{}</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
</dict>
</plist>
"#,
        exe.display()
    );
    fs::write(&plist, body).map_err(AppError::from)?;
    Ok(())
}

#[cfg(target_os = "windows")]
fn set_windows_autostart(enabled: bool) -> CmdResult<()> {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_ALL_ACCESS};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run")
        .map_err(|e| {
            AppError::new(AppErrorCode::Io, "failed to open the startup registry key")
                .with_detail(e.to_string())
        })?;

    if enabled {
        let exe = std::env::current_exe().map_err(AppError::from)?;
        key.set_value("CursorX", &exe.to_string_lossy().into_owned())
            .map_err(|e| {
                AppError::new(AppErrorCode::Io, "failed to enable auto-start")
                    .with_detail(e.to_string())
            })?;
    } else {
        let _ = key.delete_value("CursorX");
    }
    Ok(())
}
