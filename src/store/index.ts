import { create } from "zustand";
import {
  applyPack as applyPackBridge,
  applyPreset as applyPresetBridge,
  createPresetFromCurrent,
  createPresetFromPack,
  deleteBackup,
  deletePack as deletePackBridge,
  deletePreset,
  duplicatePreset,
  exportPresetToFile,
  getAppSettings,
  getPlatformInfo,
  importPresetFromFile,
  installOriginalPack as installOriginalPackBridge,
  listBackups,
  listPacks,
  listPresets,
  restoreBackup as restoreBackupBridge,
  restoreDefaults as restoreDefaultsBridge,
  resetBackground as resetBackgroundBridge,
  setAutoStart as setAutoStartBridge,
  setBackgroundImage as setBackgroundImageBridge,
  setCloseToTray as setCloseToTrayBridge,
  setStartMinimized as setStartMinimizedBridge,
  togglePackFavorite as togglePackFavoriteBridge,
  togglePresetFavorite as togglePresetFavoriteBridge,
  updateAppSettings,
  updatePresetName,
} from "@/lib/bridge";
import type {
  AppSettings,
  ApplyReport,
  BackupRecord,
  BridgeError,
  BridgeResult,
  CursorPack,
  CursorPreset,
  ImportOutcome,
  OriginalMeta,
  PlatformInfo,
} from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/lib/types";
import { applyTheme, applyUIPreferences, type AccentId } from "@/lib/themes";
import { useProfileStore } from "@/store/profile";
import { useProgressionStore } from "@/store/progression";

interface AppState {
  /** loaded once at startup from the Rust backend */
  platform: PlatformInfo | null;
  platformLoading: boolean;
  platformError: BridgeError | null;

  /** persisted settings (storage layer) */
  settings: AppSettings;
  settingsLoading: boolean;
  /** keep settings and the live theme in sync */
  updateSettings: (
    patch: Partial<AppSettings>,
  ) => Promise<BridgeResult<AppSettings>>;
  refreshSettings: () => Promise<void>;

  /** installed packs (storage layer) */
  packs: CursorPack[];
  packsLoading: boolean;
  refreshPacks: () => Promise<void>;
  /** applies a pack to the system; refreshes settings/packs afterwards */
  applyPack: (id: string) => Promise<BridgeResult<ApplyReport>>;
  /** toggles a pack's favorite flag and refreshes the list */
  togglePackFavorite: (id: string) => Promise<BridgeResult<CursorPack>>;
  /** permanently removes a pack from the library */
  deletePack: (id: string) => Promise<BridgeResult<null>>;
  /** installs a generated CursorX Originals pack from its cursor payloads */
  installOriginal: (
    meta: OriginalMeta,
    files: Record<string, number[]>,
  ) => Promise<BridgeResult<ImportOutcome>>;

  /** saved presets (storage layer) */
  presets: CursorPreset[];
  presetsLoading: boolean;
  refreshPresets: () => Promise<void>;
  createPreset: (name: string, packId?: string) => Promise<BridgeResult<CursorPreset>>;
  renamePreset: (id: string, name: string) => Promise<BridgeResult<CursorPreset>>;
  deletePreset: (id: string) => Promise<BridgeResult<null>>;
  duplicatePreset: (id: string) => Promise<BridgeResult<CursorPreset>>;
  togglePresetFavorite: (id: string) => Promise<BridgeResult<CursorPreset>>;
  applyPreset: (id: string) => Promise<BridgeResult<ApplyReport>>;
  exportPreset: (id: string, path: string) => Promise<BridgeResult<null>>;
  importPreset: (path: string) => Promise<BridgeResult<CursorPreset>>;

  /** automatic scheme snapshots */
  backups: BackupRecord[];
  backupsLoading: boolean;
  refreshBackups: () => Promise<void>;
  restoreDefaults: () => Promise<BridgeResult<ApplyReport>>;
  restoreBackup: (id: string) => Promise<BridgeResult<ApplyReport>>;
  deleteBackup: (id: string) => Promise<BridgeResult<null>>;

  /** side-effectful settings (autostart/tray/launch) */
  setAutoStart: (enabled: boolean) => Promise<BridgeResult<AppSettings>>;
  setCloseToTray: (enabled: boolean) => Promise<BridgeResult<AppSettings>>;
  setStartMinimized: (enabled: boolean) => Promise<BridgeResult<AppSettings>>;

  /** imports a local image as the active profile's background */
  setBackgroundImage: (path: string) => Promise<BridgeResult<AppSettings>>;
  /** clears any custom background for the active profile */
  resetBackground: () => Promise<BridgeResult<AppSettings>>;

  /** hydrate all backend state at startup */
  bootstrap: () => Promise<void>;

  /** re-fetch every backend-scoped collection for the active account */
  reloadAccountData: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  platform: null,
  platformLoading: true,
  platformError: null,

  settings: DEFAULT_SETTINGS,
  settingsLoading: true,
  updateSettings: async (patch) => {
    const next: AppSettings = { ...get().settings, ...patch };
    const result = await updateAppSettings(next);
    if (result.ok) {
      applyTheme({
        themeId: result.data.themeId,
        mode: result.data.themeMode,
        accent: result.data.accent as AccentId,
      });
      applyUIPreferences({
        animationsEnabled: result.data.animationsEnabled,
        transparencyEnabled: result.data.transparencyEnabled,
      });
      set({ settings: result.data });
    }
    return result;
  },
  refreshSettings: async () => {
    const result = await getAppSettings();
    if (result.ok) {
      applyTheme({
        themeId: result.data.themeId,
        mode: result.data.themeMode,
        accent: result.data.accent as AccentId,
      });
      applyUIPreferences({
        animationsEnabled: result.data.animationsEnabled,
        transparencyEnabled: result.data.transparencyEnabled,
      });
      set({ settings: result.data });
    }
  },

  packs: [],
  packsLoading: true,
  refreshPacks: async () => {
    set({ packsLoading: true });
    const result = await listPacks();
    if (result.ok) set({ packs: result.data, packsLoading: false });
    else set({ packsLoading: false });
  },
  applyPack: async (id) => {
    const result = await applyPackBridge(id);
    if (result.ok) {
      await Promise.all([get().refreshSettings(), get().refreshPacks()]);
    }
    return result;
  },
  togglePackFavorite: async (id) => {
    const result = await togglePackFavoriteBridge(id);
    if (result.ok) await get().refreshPacks();
    return result;
  },
  deletePack: async (id) => {
    const result = await deletePackBridge(id);
    if (result.ok) await get().refreshPacks();
    return result;
  },
  installOriginal: async (meta, files) => {
    const result = await installOriginalPackBridge(meta, files);
    if (result.ok) await get().refreshPacks();
    return result;
  },

  presets: [],
  presetsLoading: true,
  refreshPresets: async () => {
    set({ presetsLoading: true });
    const result = await listPresets();
    if (result.ok) set({ presets: result.data, presetsLoading: false });
    else set({ presetsLoading: false });
  },
  createPreset: async (name, packId) => {
    const result = packId
      ? await createPresetFromPack(name, packId)
      : await createPresetFromCurrent(name);
    if (result.ok) await get().refreshPresets();
    return result;
  },
  renamePreset: async (id, name) => {
    const result = await updatePresetName(id, name);
    if (result.ok) await get().refreshPresets();
    return result;
  },
  deletePreset: async (id) => {
    const result = await deletePreset(id);
    if (result.ok) await get().refreshPresets();
    return result;
  },
  duplicatePreset: async (id) => {
    const result = await duplicatePreset(id);
    if (result.ok) await get().refreshPresets();
    return result;
  },
  togglePresetFavorite: async (id) => {
    const result = await togglePresetFavoriteBridge(id);
    if (result.ok) await get().refreshPresets();
    return result;
  },
  applyPreset: async (id) => {
    const result = await applyPresetBridge(id);
    if (result.ok) {
      await Promise.all([get().refreshSettings(), get().refreshPresets()]);
    }
    return result;
  },
  exportPreset: async (id, path) => {
    return exportPresetToFile(id, path);
  },
  importPreset: async (path) => {
    const result = await importPresetFromFile(path);
    if (result.ok) await get().refreshPresets();
    return result;
  },

  backups: [],
  backupsLoading: true,
  refreshBackups: async () => {
    set({ backupsLoading: true });
    const result = await listBackups();
    if (result.ok) set({ backups: result.data, backupsLoading: false });
    else set({ backupsLoading: false });
  },
  restoreDefaults: async () => {
    const result = await restoreDefaultsBridge();
    if (result.ok) {
      await Promise.all([get().refreshSettings(), get().refreshBackups()]);
    }
    return result;
  },
  restoreBackup: async (id) => {
    const result = await restoreBackupBridge(id);
    if (result.ok) {
      await Promise.all([get().refreshSettings(), get().refreshBackups()]);
    }
    return result;
  },
  deleteBackup: async (id) => {
    const result = await deleteBackup(id);
    if (result.ok) await get().refreshBackups();
    return result;
  },

  setAutoStart: async (enabled) => {
    const result = await setAutoStartBridge(enabled);
    if (result.ok) set({ settings: result.data });
    return result;
  },
  setCloseToTray: async (enabled) => {
    const result = await setCloseToTrayBridge(enabled);
    if (result.ok) set({ settings: result.data });
    return result;
  },
  setStartMinimized: async (enabled) => {
    const result = await setStartMinimizedBridge(enabled);
    if (result.ok) set({ settings: result.data });
    return result;
  },

  setBackgroundImage: async (path) => {
    const result = await setBackgroundImageBridge(path);
    if (result.ok) set({ settings: result.data });
    return result;
  },
  resetBackground: async () => {
    const result = await resetBackgroundBridge();
    if (result.ok) set({ settings: result.data });
    return result;
  },

  bootstrap: async () => {
    set({ platformLoading: true });
    const platformResult = await getPlatformInfo();
    if (platformResult.ok) {
      set({ platform: platformResult.data, platformLoading: false });
    } else {
      set({ platformError: platformResult.error, platformLoading: false });
    }

    set({ settingsLoading: true });
    const settingsResult = await getAppSettings();
    if (settingsResult.ok) {
      applyTheme({
        themeId: settingsResult.data.themeId,
        mode: settingsResult.data.themeMode,
        accent: settingsResult.data.accent as AccentId,
      });
      applyUIPreferences({
        animationsEnabled: settingsResult.data.animationsEnabled,
        transparencyEnabled: settingsResult.data.transparencyEnabled,
      });
      set({ settings: settingsResult.data, settingsLoading: false });
    } else {
      set({ settingsLoading: false });
    }

    await Promise.all([
      get().refreshPacks(),
      get().refreshPresets(),
      get().refreshBackups(),
      useProfileStore.getState().refresh(),
      useProgressionStore.getState().refresh(),
    ]);
  },

  reloadAccountData: async () => {
    await Promise.all([
      get().refreshSettings(),
      get().refreshPacks(),
      get().refreshPresets(),
      get().refreshBackups(),
      useProgressionStore.getState().refresh(),
    ]);
  },
}));

/**
 * Reapplies the active theme whenever the OS brightness preference changes,
 * so `themeMode: "system"` follows the OS in real time.
 */
export function watchSystemTheme(): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const handler = () => {
    const { settings } = useAppStore.getState();
    if (settings.themeMode === "system") {
      applyTheme({
        themeId: settings.themeId,
        mode: settings.themeMode,
        accent: settings.accent as AccentId,
      });
    }
    applyUIPreferences({
      animationsEnabled: settings.animationsEnabled,
      transparencyEnabled: settings.transparencyEnabled,
    });
  };
  media.addEventListener("change", handler);
  return () => media.removeEventListener("change", handler);
}
