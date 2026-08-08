/**
 * Shared type contracts between the Rust backend and the React frontend.
 * These mirror the DTOs defined in `src-tauri/src/domain` and are kept
 * in lockstep with the Rust serde types. Do not drift them independently.
 */

export type TargetPlatform = "windows" | "macos" | "linux" | "unknown";

/** One slot entry in an OS cursor scheme (frontend mirror of CursorSchemeEntry). */
export interface CursorSchemeEntry {
  slot: string;
  file?: string;
}

/** A full cursor scheme mapping every slot to a file (or system default). */
export interface CursorScheme {
  entries: CursorSchemeEntry[];
}

/** Unified error shape surfaced from the Rust backend. */
export interface BridgeError {
  code: string;
  message: string;
  /** optional underlying OS error string, for logging/UI detail */
  detail?: string;
  /** plain-language fix a normal user can act on */
  hint?: string;
}

/** Rarity tier for CursorX Originals, game-cosmetic style. */
export type Rarity = "common" | "rare" | "epic" | "legendary";

/** Actionable, plain-language guidance surfaced next to apply actions. */
export interface PlatformGuidance {
  title: string;
  message: string;
  steps: string[];
  actionLabel?: string;
}

export interface PlatformCapabilities {
  supportsSystemCursor: boolean;
  supportsRestoreDefaults: boolean;
  supportsPreview: boolean;
  supportsImport: boolean;
  supportsPresets: boolean;
}

export interface PlatformInfo {
  platform: TargetPlatform;
  /** e.g. "Windows 11 Pro" or "macOS 15.0" */
  osLabel: string;
  /** true when the current platform can apply system cursors globally */
  supportsSystemCursor: boolean;
  capabilities: PlatformCapabilities;
  /** human-readable limitation description for unsupported platforms */
  limitation?: string;
  /** guidance for applying cursors on this platform (works, doesn't, fixes) */
  applyGuidance?: PlatformGuidance;
}

/** Provenance metadata for a "CursorX Originals" pack. */
export interface PackOrigin {
  slug: string;
  collection: string;
  category: string;
  rarity: Rarity;
  /** artwork key used to render the pack preview */
  art: string;
}

/** The public identity of the active profile (Google account or guest). */
export interface GoogleProfile {
  /** `"google"` for OAuth accounts, `"guest"` for local beta profiles. */
  kind: "google" | "guest";
  /** Google account id (`sub`) for Google profiles; `"guest"` otherwise. */
  id: string;
  /** effective display name (editable nickname, seeded on first use) */
  name: string;
  /** Google account email, present for Google profiles only */
  email?: string;
  /** Google avatar URL, the fallback when no custom avatar is set */
  picture?: string;
  /** absolute path to the user's persisted custom avatar, when uploaded */
  avatar?: string;
  /** epoch ms when the profile was first created */
  createdAt: number;
  /** epoch ms of the most recent sign-in / profile activation */
  lastSignedInAt: number;
}

/** Per-profile progression data (playtime + launches), scoped per account. */
export interface Progression {
  /** total wall-clock seconds CursorX has been running for this profile */
  playtimeSeconds: number;
  /** number of times the app has been launched for this profile */
  launches: number;
  /** epoch ms of the last playtime persistence */
  updatedAt: number;
}

/** Metadata the frontend sends when installing an original pack. */
export interface OriginalMeta {
  slug: string;
  name: string;
  version: string;
  description: string;
  category: string;
  rarity: Rarity;
  art: string;
}

/** Full runtime health snapshot, surfaced on the Settings page. */
export interface Diagnostics {
  platform: PlatformInfo;
  provider: string;
  dataDir: string;
  packCount: number;
  originalCount: number;
  presetCount: number;
  backupCount: number;
  activePackName?: string;
  settings: AppSettings;
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* Storage layer models (mirror `src-tauri/src/domain`)               */
/* ------------------------------------------------------------------ */

export type BridgeResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: BridgeError };

/** Provenance of an installed cursor pack. */
export interface PackSource {
  kind: "folder" | "archive" | "original";
  /** original folder or archive path the pack was imported from */
  path: string;
}

/**
 * A single installed cursor pack. `scheme` file paths are relative to the
 * pack's install directory under the app data folder.
 */
export interface CursorPack {
  id: string;
  name: string;
  version: string;
  author?: string;
  description?: string;
  installedAt: number;
  updatedAt: number;
  source: PackSource;
  scheme: CursorScheme;
  /** whether the user bookmarked the pack in the UI */
  favorite: boolean;
  /** timestamp of the last apply, if ever */
  lastUsedAt?: number;
  /** provenance metadata for packs from the CursorX Originals collection */
  origin?: PackOrigin;
}

/** Outcome of a pack import, including validation and duplicate detection. */
export interface ImportOutcome {
  /** the installed pack (already persisted) */
  pack: CursorPack;
  /** number of cursor files found in the source */
  filesFound: number;
  /** number of system slots the pack maps to cursor files */
  mappedSlots: number;
  /** id of an existing pack this import is a likely duplicate of */
  duplicateOf?: string;
  /** non-fatal issues discovered while importing */
  warnings: string[];
}

/** A user-named snapshot of a complete cursor scheme. */
export interface CursorPreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  scheme: CursorScheme;
  /** whether the user bookmarked the preset in the UI */
  favorite: boolean;
  /** timestamp of the last apply, if ever */
  lastUsedAt?: number;
}

/** Persisted application settings. */
export interface AppSettings {
  schemaVersion: number;
  /** id of the active theme, see `src/lib/themes.ts` */
  themeId: string;
  /** brightness mode: "dark" | "light" | "system" */
  themeMode: "dark" | "light" | "system";
  /** accent tint applied on top of the theme */
  accent: string;
  /** theme ids bookmarked in the theme gallery */
  favoriteThemes: string[];
  autoStart: boolean;
  backupEnabled: boolean;
  backupsKeep: number;
  /** keep running in the background (tray) when the window closes */
  closeToTray: boolean;
  /** start silently in the system tray */
  startMinimized: boolean;
  animationsEnabled: boolean;
  transparencyEnabled: boolean;
  language: string;
  autoUpdates: boolean;
  lastActivePackId?: string;
  /** built-in background preset id (see `src/lib/themes.ts`), when a custom
   *  background rather than the bare theme is active. Scoped per profile. */
  backgroundPreset?: string;
  /** absolute path of an imported background image, when set. Scoped per
   *  profile. Mutually exclusive with `backgroundPreset`. */
  backgroundImage?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 4,
  themeId: "midnight",
  themeMode: "dark",
  accent: "indigo",
  favoriteThemes: [],
  autoStart: false,
  backupEnabled: true,
  backupsKeep: 10,
  closeToTray: true,
  startMinimized: false,
  animationsEnabled: true,
  transparencyEnabled: true,
  language: "en",
  autoUpdates: true,
  lastActivePackId: undefined,
};

/** Outcome of an apply / restore operation. */
export interface ApplyReport {
  /** id of the automatic backup taken before the change, if enabled */
  backupId?: string;
  /** number of cursor slots written to the system */
  slotsChanged: number;
  /** the scheme that was applied (absolute file paths) */
  scheme: CursorScheme;
}

/** A scheme snapshot taken before a mutating operation. */
export interface BackupRecord {
  id: string;
  createdAt: number;
  reason?: string;
  scheme: CursorScheme;
}

/** Preview-ready view of an installed pack. */
export interface PackPreview {
  id: string;
  name: string;
  version: string;
  description?: string;
  slots: PreviewSlot[];
}

/** One mapped slot inside a pack preview. */
export interface PreviewSlot {
  slot: string;
  /** absolute path to the cursor file, if it still exists */
  file?: string;
  name: string;
  size: number;
}
