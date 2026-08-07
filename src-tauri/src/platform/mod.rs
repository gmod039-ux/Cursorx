pub mod macos;
pub mod provider;
#[cfg(windows)]
pub mod windows;

use serde::Serialize;

use crate::domain::cursor::PlatformCapabilities;

pub use provider::CursorProvider;

/// Target platform, normalized for the frontend.
///
/// Only the variant for the compiled target is ever constructed at runtime;
/// the remaining variants are part of the stable serialized contract (they can
/// arrive from a frontend or be compiled on another OS), so the analyzer is
/// told not to flag them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
#[allow(dead_code)]
pub enum TargetPlatform {
    Windows,
    Macos,
    Linux,
    Unknown,
}

impl TargetPlatform {
    pub fn current() -> Self {
        #[cfg(target_os = "windows")]
        {
            TargetPlatform::Windows
        }
        #[cfg(target_os = "macos")]
        {
            TargetPlatform::Macos
        }
        #[cfg(target_os = "linux")]
        {
            TargetPlatform::Linux
        }
        #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
        {
            TargetPlatform::Unknown
        }
    }

    /// Whether this platform can globally replace the system cursor.
    pub const fn supports_system_cursor(self) -> bool {
        matches!(self, TargetPlatform::Windows)
    }

    /// Human-readable limitation for platforms that cannot change system cursors.
    pub const fn limitation(self) -> Option<&'static str> {
        match self {
            TargetPlatform::Windows | TargetPlatform::Linux => None,
            TargetPlatform::Macos => Some(
                "macOS does not allow third-party apps to replace the global system \
                 cursor. You can preview and manage cursor packs here, and apply them \
                 only on Windows.",
            ),
            TargetPlatform::Unknown => Some(
                "This platform does not expose a global cursor API. Preview and \
                 management remain available.",
            ),
        }
    }
}

/// Resolves the active [`CursorProvider`] for the current platform.
///
/// This is the single dispatch point for OS-adapter selection. Adding a new
/// platform only requires appending one `cfg` arm plus its provider module.
pub fn current_provider() -> &'static dyn CursorProvider {
    #[cfg(target_os = "windows")]
    {
        static PROVIDER: windows::WindowsProvider = windows::WindowsProvider;
        &PROVIDER
    }
    #[cfg(target_os = "macos")]
    {
        static PROVIDER: macos::MacosProvider = macos::MacosProvider;
        &PROVIDER
    }
    #[cfg(target_os = "linux")]
    {
        // A Linux provider would live here; until then it is treated like
        // macOS (cursor replacement unsupported system-wide).
        static PROVIDER: macos::MacosProvider = macos::MacosProvider;
        &PROVIDER
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        compile_error!("CursorX currently supports only Windows, macOS, and Linux");
    }
}

/// Computes the current platform's cursor capabilities, mirroring the
/// active provider.
pub fn current_capabilities() -> PlatformCapabilities {
    current_provider().capabilities()
}

/// Runtime OS descriptor sent to the frontend.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub platform: TargetPlatform,
    pub os_label: String,
    pub supports_system_cursor: bool,
    pub capabilities: PlatformCapabilities,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limitation: Option<&'static str>,
}

impl PlatformInfo {
    pub fn current() -> Self {
        let platform = TargetPlatform::current();
        Self {
            platform,
            os_label: os_label(),
            supports_system_cursor: platform.supports_system_cursor(),
            capabilities: current_capabilities(),
            limitation: platform.limitation(),
        }
    }
}

fn os_label() -> String {
    #[cfg(target_os = "macos")]
    {
        let version = std::fs::read_to_string("/System/Library/CoreServices/SystemVersion.plist")
            .ok()
            .and_then(|s| {
                let lines: Vec<String> = s.lines().map(|l| l.trim().to_string()).collect();
                lines.windows(2).find_map(|pair| {
                    if pair[0] == "<key>ProductVersion</key>" {
                        Some(
                            pair[1]
                                .trim_end_matches("</string>")
                                .trim_start_matches("<string>")
                                .to_string(),
                        )
                    } else {
                        None
                    }
                })
            });
        match version {
            Some(v) => format!("macOS {v}"),
            None => "macOS".to_string(),
        }
    }
    #[cfg(target_os = "windows")]
    {
        format!("Windows {}-bit", std::mem::size_of::<usize>() * 8)
    }
    #[cfg(target_os = "linux")]
    {
        "Linux".to_string()
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        "Unknown".to_string()
    }
}
