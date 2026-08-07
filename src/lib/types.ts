/**
 * Shared type contracts between the Rust backend and the React frontend.
 * These mirror the DTOs defined in `src-tauri/src/domain` and are kept
 * in lockstep with the Rust serde types. Do not drift them independently.
 */

export type TargetPlatform = "windows" | "macos" | "linux" | "unknown";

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
}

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
}

export type BridgeResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: BridgeError };

/* ------------------------------------------------------------------ */
/* Storage layer models (mirror `src-tauri/src/domain`)               */
/* ------------------------------------------------------------------ */

/** Provenance of an installed cursor pack. */
export interface PackSource {
  kind: "folder" | "archive";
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
  trayEnabled: boolean;
  startMinimized: boolean;
  animationsEnabled: boolean;
  transparencyEnabled: boolean;
  language: string;
  autoUpdates: boolean;
  lastActivePackId?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 2,
  themeId: "midnight",
  themeMode: "dark",
  accent: "indigo",
  favoriteThemes: [],
  autoStart: false,
  backupEnabled: true,
  backupsKeep: 10,
  trayEnabled: false,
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
