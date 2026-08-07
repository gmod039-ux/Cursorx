import { create } from "zustand";
import {
  applyPack as applyPackBridge,
  applyPreset as applyPresetBridge,
  createPresetFromCurrent,
  createPresetFromPack,
  deleteBackup,
  deletePreset,
  exportPresetToFile,
  getAppSettings,
  getPlatformInfo,
  importPresetFromFile,
  listBackups,
  listPacks,
  listPresets,
  restoreBackup as restoreBackupBridge,
  restoreDefaults as restoreDefaultsBridge,
  setAutoStart as setAutoStartBridge,
  setTrayEnabled as setTrayEnabledBridge,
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
  PlatformInfo,
} from "@/lib/types";

type Theme = "dark" | "light";

interface AppState {
  /** loaded once at startup from the Rust backend */
  platform: PlatformInfo | null;
  platformLoading: boolean;
  platformError: BridgeError | null;

  /** persisted settings (storage layer) */
  settings: AppSettings | null;
  settingsLoading: boolean;
  /** dark mode first; light may be added later */
  theme: Theme;
  /** keep settings and the local theme in sync */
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

  /** saved presets (storage layer) */
  presets: CursorPreset[];
  presetsLoading: boolean;
  refreshPresets: () => Promise<void>;
  createPreset: (name: string, packId?: string) => Promise<BridgeResult<CursorPreset>>;
  renamePreset: (id: string, name: string) => Promise<BridgeResult<CursorPreset>>;
  deletePreset: (id: string) => Promise<BridgeResult<null>>;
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

  /** side-effectful settings (autostart/tray) */
  setAutoStart: (enabled: boolean) => Promise<BridgeResult<AppSettings>>;
  setTrayEnabled: (enabled: boolean) => Promise<BridgeResult<AppSettings>>;

  /** hydrate all backend state at startup */
  bootstrap: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  platform: null,
  platformLoading: true,
  platformError: null,

  settings: null,
  settingsLoading: true,
  theme: "dark",
  updateSettings: async (patch) => {
    const current =
      get().settings ?? (await getAppSettings().then((r) => (r.ok ? r.data : null)));
    const next: AppSettings = { ...(current ?? ({} as AppSettings)), ...patch };
    const result = await updateAppSettings(next);
    if (result.ok) {
      applyThemeToDocument(result.data.theme);
      set({ settings: result.data, theme: normalizeTheme(result.data.theme) });
    }
    return result;
  },
  refreshSettings: async () => {
    const result = await getAppSettings();
    if (result.ok) {
      applyThemeToDocument(result.data.theme);
      set({ settings: result.data, theme: normalizeTheme(result.data.theme) });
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
  setTrayEnabled: async (enabled) => {
    const result = await setTrayEnabledBridge(enabled);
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
      applyThemeToDocument(settingsResult.data.theme);
      set({
        settings: settingsResult.data,
        theme: normalizeTheme(settingsResult.data.theme),
        settingsLoading: false,
      });
    } else {
      set({ settingsLoading: false });
    }

    await Promise.all([
      get().refreshPacks(),
      get().refreshPresets(),
      get().refreshBackups(),
    ]);
  },
}));

function normalizeTheme(theme: string): Theme {
  return theme === "light" ? "light" : "dark";
}

/** Applies the resolved theme to the document so the CSS tokens swap. */
function applyThemeToDocument(theme: string): void {
  if (typeof document === "undefined") return;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : theme;
  document.documentElement.dataset.theme = resolved === "light" ? "light" : "dark";
}
