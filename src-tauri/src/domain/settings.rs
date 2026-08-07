//! User-configurable application settings.
//!
//! Persisted as a single JSON document by the storage layer. Defaults are
//! applied the first time the file is created and every time a field is
//! missing from an older document. Documents written by schema v1 are
//! migrated to v2 on read so old installs keep their theme choice.

use serde::{Deserialize, Serialize};

/// Application-wide settings.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    /// Document schema version; bumped when fields are added or removed.
    pub schema_version: i32,
    /// Id of the active theme (`src/lib/themes.ts`).
    pub theme_id: String,
    /// Brightness mode: `"dark"`, `"light"`, or `"system"`.
    pub theme_mode: String,
    /// Accent tint applied on top of the theme (see `ACCENTS` in themes.ts).
    pub accent: String,
    /// Theme ids the user bookmarked in the theme gallery.
    pub favorite_themes: Vec<String>,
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
    /// Whether UI motion and transitions are rendered.
    pub animations_enabled: bool,
    /// Whether translucency / backdrop-blur effects are rendered.
    pub transparency_enabled: bool,
    /// UI language code (architecture is in place; `"en"` ships first).
    pub language: String,
    /// Whether the app checks for and installs updates automatically.
    pub auto_updates: bool,
    /// Id of the pack that is currently active, if any.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_active_pack_id: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            schema_version: 2,
            theme_id: "midnight".to_string(),
            theme_mode: "dark".to_string(),
            accent: "indigo".to_string(),
            favorite_themes: Vec::new(),
            auto_start: false,
            backup_enabled: true,
            backups_keep: 10,
            tray_enabled: false,
            start_minimized: false,
            animations_enabled: true,
            transparency_enabled: true,
            language: "en".to_string(),
            auto_updates: true,
            last_active_pack_id: None,
        }
    }
}

/// Schema v1 document (superset of the fields v1 wrote). Used purely to
/// migrate legacy settings into the v2 shape.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppSettingsV1 {
    /// Consumed by `parse_settings` before construction, but kept on the
    /// struct so unknown/legacy documents still deserialize cleanly.
    #[serde(default)]
    #[allow(dead_code)]
    schema_version: Option<i32>,
    #[serde(default = "default_theme")]
    theme: String,
    #[serde(default)]
    auto_start: bool,
    #[serde(default = "default_true")]
    backup_enabled: bool,
    #[serde(default = "default_keep")]
    backups_keep: i32,
    #[serde(default)]
    tray_enabled: bool,
    #[serde(default)]
    start_minimized: bool,
    #[serde(default)]
    last_active_pack_id: Option<String>,
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_true() -> bool {
    true
}

fn default_keep() -> i32 {
    10
}

impl AppSettingsV1 {
    /// Converts a v1 document into the v2 shape, preserving the user's
    /// theme selection: dark → the default "Midnight" theme, light →
    /// "Midnight" in light mode, system → "Midnight" following the OS.
    fn into_v2(self) -> AppSettings {
        let (theme_id, theme_mode) = match self.theme.as_str() {
            "light" => ("midnight".to_string(), "light".to_string()),
            "system" => ("midnight".to_string(), "system".to_string()),
            _ => ("midnight".to_string(), "dark".to_string()),
        };
        AppSettings {
            schema_version: 2,
            theme_id,
            theme_mode,
            accent: "indigo".to_string(),
            favorite_themes: Vec::new(),
            auto_start: self.auto_start,
            backup_enabled: self.backup_enabled,
            backups_keep: self.backups_keep,
            tray_enabled: self.tray_enabled,
            start_minimized: self.start_minimized,
            animations_enabled: true,
            transparency_enabled: true,
            language: "en".to_string(),
            auto_updates: true,
            last_active_pack_id: self.last_active_pack_id,
        }
    }
}

/// Deserializes settings, transparently migrating v1 documents to v2.
///
/// v2 documents are parsed as-is; anything older (or missing the schema
/// version) goes through [`AppSettingsV1::into_v2`].
pub fn parse_settings(raw: &str) -> Result<AppSettings, serde_json::Error> {
    let version: serde_json::Value = serde_json::from_str(raw)?;
    let schema = version
        .get("schemaVersion")
        .and_then(serde_json::Value::as_i64)
        .unwrap_or(1);
    if schema >= 2 {
        serde_json::from_str(raw)
    } else {
        let v1: AppSettingsV1 = serde_json::from_str(raw)?;
        Ok(v1.into_v2())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_v2_documents_unchanged() {
        let raw = r#"{"schemaVersion":2,"themeId":"nord","themeMode":"system","accent":"cyan","favoriteThemes":["nord"],"autoStart":true,"backupEnabled":true,"backupsKeep":5,"trayEnabled":true,"startMinimized":false,"animationsEnabled":true,"transparencyEnabled":true,"language":"en","autoUpdates":true}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 2);
        assert_eq!(settings.theme_id, "nord");
        assert_eq!(settings.theme_mode, "system");
        assert_eq!(settings.accent, "cyan");
        assert_eq!(settings.favorite_themes, vec!["nord".to_string()]);
        assert!(settings.auto_start);
        assert_eq!(settings.backups_keep, 5);
    }

    #[test]
    fn migrates_v1_documents() {
        let raw = r#"{"schemaVersion":1,"theme":"light","autoStart":false,"backupEnabled":true,"backupsKeep":10,"trayEnabled":false,"startMinimized":false}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 2);
        assert_eq!(settings.theme_id, "midnight");
        assert_eq!(settings.theme_mode, "light");
        assert_eq!(settings.accent, "indigo");
        assert_eq!(settings.backups_keep, 10);
        assert!(settings.animations_enabled);
    }

    #[test]
    fn migrates_documents_without_a_schema_version() {
        let raw = r#"{"theme":"dark","autoStart":true}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 2);
        assert_eq!(settings.theme_mode, "dark");
        assert!(settings.auto_start);
    }
}
