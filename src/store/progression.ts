import { create } from "zustand";
import { getProgression as getProgressionBridge } from "@/lib/bridge";

interface ProgressionState {
  /** total wall-clock seconds the app has run for the active profile */
  playtimeSeconds: number;
  /** number of app launches recorded for the active profile */
  launches: number;
  /** true once the first backend read has completed */
  loaded: boolean;
  /** pull the latest values from the backend (called after auth switches too) */
  refresh: () => Promise<void>;
  /** begin periodic polling; returns a cleanup function */
  start: () => () => void;
}

export const useProgressionStore = create<ProgressionState>((set) => ({
  playtimeSeconds: 0,
  launches: 0,
  loaded: false,

  refresh: async () => {
    const result = await getProgressionBridge();
    if (result.ok) {
      set({
        playtimeSeconds: result.data.playtimeSeconds,
        launches: result.data.launches,
        loaded: true,
      });
    }
  },

  start: () => {
    let stopped = false;
    void useProgressionStore.getState().refresh();
    const id = window.setInterval(() => {
      if (stopped) return;
      void useProgressionStore.getState().refresh();
    }, 30_000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  },
}));
