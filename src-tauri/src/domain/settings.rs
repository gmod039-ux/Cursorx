//! User-configurable application settings.
//!
//! Persisted as a single JSON document by the storage layer. Defaults are
//! applied the first time the file is created and every time a field is
//! missing from an older document.

use serde::{Deserialize, Serialize};

/// Application-wide settings.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    /// Document schema version; bumped when fields are added or removed.
    pub schema_version: i32,
    /// UI theme. One of `"dark"`, `"light"`, or `"system"`.
    pub theme: String,
    /// Launch CursorX automatically at sign-in.
    pub auto_start: bool,
    /// Snapshot the current scheme before every apply.
    pub backup_enabled: bool,
    /// Number of automatic backups to keep on disk.
    pub backups_keep: i32,
    /// Keep CursorX resident in the system tray when the window closes.
    pub tray_enabled: bool,
    /// Start hidden in the tray instead of opening the window.
    pub start_minimized: bool,
    /// Id of the pack that is currently active, if any.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_active_pack_id: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            schema_version: 1,
            theme: "dark".to_string(),
            auto_start: false,
            backup_enabled: true,
            backups_keep: 10,
            tray_enabled: false,
            start_minimized: false,
            last_active_pack_id: None,
        }
    }
}
