//! User-configurable application settings.
//!
//! Persisted as a single JSON document by the storage layer. Defaults are
//! applied the first time the file is created and every time a field is
//! missing from an older document. Documents written by older schema
//! versions are migrated on read so existing installs keep their choices.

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
    /// Keep CursorX running in the background (system tray) when the window
    /// is closed. When disabled, closing the window quits the application.
    pub close_to_tray: bool,
    /// Start CursorX silently in the system tray instead of opening a window.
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
    /// Built-in background preset id (`src/lib/themes.ts`), when a custom
    /// background rather than the bare theme is active. Scoped per profile.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background_preset: Option<String>,
    /// Absolute path of an imported background image, when one is set. Scoped
    /// per profile. Mutually exclusive with `background_preset`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background_image: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            schema_version: 4,
            theme_id: "midnight".to_string(),
            theme_mode: "dark".to_string(),
            accent: "indigo".to_string(),
            favorite_themes: Vec::new(),
            auto_start: false,
            backup_enabled: true,
            backups_keep: 10,
            close_to_tray: true,
            start_minimized: false,
            animations_enabled: true,
            transparency_enabled: true,
            language: "en".to_string(),
            auto_updates: true,
            last_active_pack_id: None,
            background_preset: None,
            background_image: None,
        }
    }
}

/// Schema v1 document (superset of the fields v1 wrote). Used purely to
/// migrate legacy settings into the v3 shape.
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

/// Schema v2 document: v2 split the theme out of a single `theme` string and
/// predates the "close to tray" setting. Used purely to migrate into v3.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppSettingsV2 {
    #[serde(default)]
    theme_id: String,
    #[serde(default = "default_theme_mode")]
    theme_mode: String,
    #[serde(default)]
    accent: String,
    #[serde(default)]
    favorite_themes: Vec<String>,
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
    #[serde(default = "default_true")]
    animations_enabled: bool,
    #[serde(default = "default_true")]
    transparency_enabled: bool,
    #[serde(default = "default_language")]
    language: String,
    #[serde(default = "default_true")]
    auto_updates: bool,
    #[serde(default)]
    last_active_pack_id: Option<String>,
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_theme_mode() -> String {
    "dark".to_string()
}

fn default_language() -> String {
    "en".to_string()
}

fn default_true() -> bool {
    true
}

fn default_keep() -> i32 {
    10
}

impl AppSettingsV1 {
    /// Converts a v1 document into the v4 shape, preserving the user's
    /// theme selection: dark → the default "Midnight" theme, light →
    /// "Midnight" in light mode, system → "Midnight" following the OS.
    fn into_v4(self) -> AppSettings {
        let (theme_id, theme_mode) = match self.theme.as_str() {
            "light" => ("midnight".to_string(), "light".to_string()),
            "system" => ("midnight".to_string(), "system".to_string()),
            _ => ("midnight".to_string(), "dark".to_string()),
        };
        AppSettings {
            schema_version: 4,
            theme_id,
            theme_mode,
            accent: "indigo".to_string(),
            favorite_themes: Vec::new(),
            auto_start: self.auto_start,
            backup_enabled: self.backup_enabled,
            backups_keep: self.backups_keep,
            close_to_tray: self.tray_enabled,
            start_minimized: self.start_minimized,
            animations_enabled: true,
            transparency_enabled: true,
            language: "en".to_string(),
            auto_updates: true,
            last_active_pack_id: self.last_active_pack_id,
            background_preset: None,
            background_image: None,
        }
    }
}

impl AppSettingsV2 {
    /// Converts a v2 document into the v4 shape. The old `tray_enabled`
    /// flag governed both the tray's presence and close-to-tray behavior,
    /// so it maps straight onto `close_to_tray`.
    fn into_v4(self) -> AppSettings {
        AppSettings {
            schema_version: 4,
            theme_id: if self.theme_id.is_empty() {
                "midnight".to_string()
            } else {
                self.theme_id
            },
            theme_mode: if self.theme_mode.is_empty() {
                "dark".to_string()
            } else {
                self.theme_mode
            },
            accent: if self.accent.is_empty() {
                "indigo".to_string()
            } else {
                self.accent
            },
            favorite_themes: self.favorite_themes,
            auto_start: self.auto_start,
            backup_enabled: self.backup_enabled,
            backups_keep: self.backups_keep,
            close_to_tray: self.tray_enabled,
            start_minimized: self.start_minimized,
            animations_enabled: self.animations_enabled,
            transparency_enabled: self.transparency_enabled,
            language: self.language,
            auto_updates: self.auto_updates,
            last_active_pack_id: self.last_active_pack_id,
            background_preset: None,
            background_image: None,
        }
    }
}

/// Deserializes settings, transparently migrating older documents to v4.
///
/// v4 documents are parsed as-is; v3, v2 and v1 (or missing schema version)
/// go through their migration paths. v3 documents already contain every field
/// (the new v4 fields are optional and default to `None`), so they are parsed
/// directly and simply bumped to the current schema version.
pub fn parse_settings(raw: &str) -> Result<AppSettings, serde_json::Error> {
    let version: serde_json::Value = serde_json::from_str(raw)?;
    let schema = version
        .get("schemaVersion")
        .and_then(serde_json::Value::as_i64)
        .unwrap_or(1);
    if schema >= 3 {
        let mut settings: AppSettings = serde_json::from_str(raw)?;
        settings.schema_version = 4;
        Ok(settings)
    } else if schema == 2 {
        let v2: AppSettingsV2 = serde_json::from_str(raw)?;
        Ok(v2.into_v4())
    } else {
        let v1: AppSettingsV1 = serde_json::from_str(raw)?;
        Ok(v1.into_v4())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_v4_documents_unchanged() {
        let raw = r#"{"schemaVersion":3,"themeId":"nord","themeMode":"system","accent":"cyan","favoriteThemes":["nord"],"autoStart":true,"backupEnabled":true,"backupsKeep":5,"closeToTray":false,"startMinimized":true,"animationsEnabled":true,"transparencyEnabled":true,"language":"en","autoUpdates":true}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 4);
        assert_eq!(settings.theme_id, "nord");
        assert_eq!(settings.theme_mode, "system");
        assert_eq!(settings.accent, "cyan");
        assert_eq!(settings.favorite_themes, vec!["nord".to_string()]);
        assert!(settings.auto_start);
        assert_eq!(settings.backups_keep, 5);
        assert!(!settings.close_to_tray);
        assert!(settings.start_minimized);
        assert_eq!(settings.background_preset, None);
        assert_eq!(settings.background_image, None);
    }

    #[test]
    fn migrates_v1_documents() {
        let raw = r#"{"schemaVersion":1,"theme":"light","autoStart":false,"backupEnabled":true,"backupsKeep":10,"trayEnabled":false,"startMinimized":false}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 4);
        assert_eq!(settings.theme_id, "midnight");
        assert_eq!(settings.theme_mode, "light");
        assert_eq!(settings.accent, "indigo");
        assert_eq!(settings.backups_keep, 10);
        assert!(!settings.close_to_tray);
        assert!(settings.animations_enabled);
    }

    #[test]
    fn migrates_v2_documents() {
        let raw = r#"{"schemaVersion":2,"themeId":"nord","themeMode":"system","accent":"cyan","favoriteThemes":["nord"],"autoStart":true,"backupEnabled":true,"backupsKeep":5,"trayEnabled":true,"startMinimized":true,"animationsEnabled":true,"transparencyEnabled":true,"language":"en","autoUpdates":true}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 4);
        assert_eq!(settings.theme_id, "nord");
        assert!(settings.close_to_tray);
        assert!(settings.start_minimized);
        assert_eq!(settings.favorite_themes, vec!["nord".to_string()]);
    }

    #[test]
    fn migrates_v2_with_tray_disabled() {
        let raw = r#"{"schemaVersion":2,"themeId":"midnight","themeMode":"dark","accent":"indigo","trayEnabled":false,"startMinimized":false}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 4);
        assert!(!settings.close_to_tray);
    }

    #[test]
    fn migrates_documents_without_a_schema_version() {
        let raw = r#"{"theme":"dark","autoStart":true}"#;
        let settings = parse_settings(raw).unwrap();
        assert_eq!(settings.schema_version, 4);
        assert_eq!(settings.theme_mode, "dark");
        assert!(settings.auto_start);
    }

    #[test]
    fn close_to_tray_defaults_to_true_for_fresh_documents() {
        assert!(AppSettings::default().close_to_tray);
    }
}
