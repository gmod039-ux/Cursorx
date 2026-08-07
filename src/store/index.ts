import { create } from "zustand";
import {
  getAppSettings,
  getPlatformInfo,
  listPacks,
  listPresets,
  updateAppSettings,
} from "@/lib/bridge";
import type {
  AppSettings,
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

  /** installed packs (storage layer) */
  packs: CursorPack[];
  packsLoading: boolean;
  refreshPacks: () => Promise<void>;

  /** saved presets (storage layer) */
  presets: CursorPreset[];
  presetsLoading: boolean;
  refreshPresets: () => Promise<void>;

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
    const current = get().settings ?? (await getAppSettings().then((r) => (r.ok ? r.data : null)));
    const next: AppSettings = { ...(current ?? ({} as AppSettings)), ...patch };
    const result = await updateAppSettings(next);
    if (result.ok) {
      set({ settings: result.data, theme: normalizeTheme(result.data.theme) });
    }
    return result;
  },

  packs: [],
  packsLoading: true,
  refreshPacks: async () => {
    set({ packsLoading: true });
    const result = await listPacks();
    if (result.ok) set({ packs: result.data, packsLoading: false });
    else set({ packsLoading: false });
  },

  presets: [],
  presetsLoading: true,
  refreshPresets: async () => {
    set({ presetsLoading: true });
    const result = await listPresets();
    if (result.ok) set({ presets: result.data, presetsLoading: false });
    else set({ presetsLoading: false });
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
      set({
        settings: settingsResult.data,
        theme: normalizeTheme(settingsResult.data.theme),
        settingsLoading: false,
      });
    } else {
      set({ settingsLoading: false });
    }

    await Promise.all([get().refreshPacks(), get().refreshPresets()]);
  },
}));

function normalizeTheme(theme: string): Theme {
  return theme === "light" ? "light" : "dark";
}
