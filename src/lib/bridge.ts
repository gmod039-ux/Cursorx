import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  ApplyReport,
  BackupRecord,
  BridgeError,
  BridgeResult,
  CursorPack,
  CursorPreset,
  Diagnostics,
  GoogleProfile,
  ImportOutcome,
  OriginalMeta,
  PackPreview,
  PlatformInfo,
  Progression,
} from "./types";

/**
 * CursorX typed bridge.
 *
 * Every Rust command in `src-tauri/src/commands` is invoked exclusively
 * through this module. Commands return `Result<T, AppError>` on the Rust
 * side; we normalize failures into a `BridgeError` so the UI can react
 * to a single, typed error contract.
 */

const isTauriRuntime =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

function normalizeError(error: unknown): BridgeError {
  if (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    "message" in error
  ) {
    const e = error as Record<string, unknown>;
    return {
      code: String(e.code),
      message: String(e.message),
      detail: e.detail !== undefined ? String(e.detail) : undefined,
      hint: e.hint !== undefined ? String(e.hint) : undefined,
    };
  }
  return {
    code: "unknown",
    message: error instanceof Error ? error.message : String(error),
  };
}

/**
 * Invoke a Rust command and normalize the result.
 * Returns `{ ok: true, data }` or `{ ok: false, error }` — never throws.
 */
export async function invokeCommand<T>(command: string, args?: Record<string, unknown>): Promise<BridgeResult<T>> {
  if (!isTauriRuntime) {
    return {
      ok: false,
      error: {
        code: "not_tauri",
        message: "CursorX must be launched as a desktop application.",
      },
    };
  }
  try {
    const data = await invoke<T>(command, args);
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: normalizeError(error) };
  }
}

export function getPlatformInfo(): Promise<BridgeResult<PlatformInfo>> {
  return invokeCommand<PlatformInfo>("get_platform_info");
}

/* --- Google sign-in & profiles ------------------------------------- */

/**
 * Starts the real Google OAuth (PKCE) flow in the system browser. Resolves
 * with the signed-in profile once the user completes the consent screen. The
 * session (tokens + profile) is persisted by the Rust backend in the app data
 * directory — never in webview localStorage.
 */
export function signInWithGoogle(): Promise<BridgeResult<GoogleProfile>> {
  return invokeCommand<GoogleProfile>("sign_in_with_google");
}

/**
 * Signs out by discarding the persisted session and returning to the clean
 * local guest profile.
 */
export function signOut(): Promise<BridgeResult<GoogleProfile>> {
  return invokeCommand<GoogleProfile>("sign_out");
}

/**
 * Returns the current profile: the signed-in Google account when a session
 * exists, otherwise the local guest (signed-out) profile. The guest profile
 * is always present, so the result is never `null`.
 */
export function getCurrentProfile(): Promise<BridgeResult<GoogleProfile>> {
  return invokeCommand<GoogleProfile>("get_current_profile");
}

/** Persists a new nickname for the active profile (Google or guest). */
export function updateProfileName(
  name: string,
): Promise<BridgeResult<GoogleProfile>> {
  return invokeCommand<GoogleProfile>("update_profile_name", { name });
}

/** Persists a locally chosen image as the active profile's avatar. */
export function updateProfileAvatar(
  path: string,
): Promise<BridgeResult<GoogleProfile>> {
  return invokeCommand<GoogleProfile>("update_profile_avatar", { path });
}

/* --- Progression ---------------------------------------------------- */

/** Returns the active profile's playtime/launch progression snapshot. */
export function getProgression(): Promise<BridgeResult<Progression>> {
  return invokeCommand<Progression>("get_progression");
}

/* --- Storage ------------------------------------------------------- */

export function listPacks(): Promise<BridgeResult<CursorPack[]>> {
  return invokeCommand<CursorPack[]>("list_packs");
}

export function getPack(id: string): Promise<BridgeResult<CursorPack>> {
  return invokeCommand<CursorPack>("get_pack", { id });
}

export function listPresets(): Promise<BridgeResult<CursorPreset[]>> {
  return invokeCommand<CursorPreset[]>("list_presets");
}

export function getPreset(id: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("get_preset", { id });
}

export function getAppSettings(): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("get_app_settings");
}

export function updateAppSettings(
  settings: AppSettings,
): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("update_app_settings", { settings });
}

/** Imports a local image as the active profile's background. */
export function setBackgroundImage(
  path: string,
): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("set_background_image", { path });
}

/** Clears any custom background (image or preset) for the active profile. */
export function resetBackground(): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("reset_background");
}

/* --- Packs --------------------------------------------------------- */

export function installPackFromFolder(path: string): Promise<BridgeResult<ImportOutcome>> {
  return invokeCommand<ImportOutcome>("install_pack_from_folder", { path });
}

export function installPackFromZip(path: string): Promise<BridgeResult<ImportOutcome>> {
  return invokeCommand<ImportOutcome>("install_pack_from_zip", { path });
}

export function deletePack(id: string): Promise<BridgeResult<null>> {
  return invokeCommand<null>("delete_pack", { id });
}

export function togglePackFavorite(id: string): Promise<BridgeResult<CursorPack>> {
  return invokeCommand<CursorPack>("toggle_pack_favorite", { id });
}

export function touchPackUsed(id: string): Promise<BridgeResult<CursorPack>> {
  return invokeCommand<CursorPack>("touch_pack_used", { id });
}

export function getPackPreview(id: string): Promise<BridgeResult<PackPreview>> {
  return invokeCommand<PackPreview>("get_pack_preview", { id });
}

/* --- Apply & backups ---------------------------------------------- */

export function applyPack(id: string): Promise<BridgeResult<ApplyReport>> {
  return invokeCommand<ApplyReport>("apply_pack", { id });
}

export function restoreDefaults(): Promise<BridgeResult<ApplyReport>> {
  return invokeCommand<ApplyReport>("restore_defaults");
}

export function listBackups(): Promise<BridgeResult<BackupRecord[]>> {
  return invokeCommand<BackupRecord[]>("list_backups");
}

export function restoreBackup(id: string): Promise<BridgeResult<ApplyReport>> {
  return invokeCommand<ApplyReport>("restore_backup", { id });
}

export function deleteBackup(id: string): Promise<BridgeResult<null>> {
  return invokeCommand<null>("delete_backup", { id });
}

/* --- Presets ------------------------------------------------------- */

export function createPresetFromCurrent(name: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("create_preset_from_current", { name });
}

export function createPresetFromPack(
  name: string,
  packId: string,
): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("create_preset_from_pack", { name, packId });
}

export function updatePresetName(id: string, name: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("update_preset_name", { id, name });
}

export function deletePreset(id: string): Promise<BridgeResult<null>> {
  return invokeCommand<null>("delete_preset", { id });
}

export function duplicatePreset(id: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("duplicate_preset", { id });
}

export function togglePresetFavorite(id: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("toggle_preset_favorite", { id });
}

export function applyPreset(id: string): Promise<BridgeResult<ApplyReport>> {
  return invokeCommand<ApplyReport>("apply_preset", { id });
}

export function exportPresetToFile(id: string, path: string): Promise<BridgeResult<null>> {
  return invokeCommand<null>("export_preset_to_file", { id, path });
}

export function importPresetFromFile(path: string): Promise<BridgeResult<CursorPreset>> {
  return invokeCommand<CursorPreset>("import_preset_from_file", { path });
}

/* --- Settings ------------------------------------------------------ */

export function setAutoStart(enabled: boolean): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("set_auto_start", { enabled });
}

export function setCloseToTray(enabled: boolean): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("set_close_to_tray", { enabled });
}

export function setStartMinimized(enabled: boolean): Promise<BridgeResult<AppSettings>> {
  return invokeCommand<AppSettings>("set_start_minimized", { enabled });
}

export function openAccessibilitySettings(): Promise<BridgeResult<null>> {
  return invokeCommand<null>("open_accessibility_settings");
}

/** Reveals the CursorX data folder in the system file manager. */
export function openDataFolder(): Promise<BridgeResult<null>> {
  return invokeCommand<null>("open_data_folder");
}

/* --- Originals (built-in collection) -------------------------------- */

/**
 * Installs a built-in "CursorX Originals" pack from generated cursor files.
 * `files` maps a system slot to the raw `.cur` payload bytes.
 */
export function installOriginalPack(
  origin: OriginalMeta,
  files: Record<string, number[]>,
): Promise<BridgeResult<ImportOutcome>> {
  return invokeCommand<ImportOutcome>("install_original_pack", { origin, files });
}

/* --- Diagnostics ---------------------------------------------------- */

/** Returns a full runtime health snapshot for the Settings page. */
export function getDiagnostics(): Promise<BridgeResult<Diagnostics>> {
  return invokeCommand<Diagnostics>("get_diagnostics");
}
