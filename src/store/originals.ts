import { create } from "zustand";
import { accountScopeKey } from "@/store/profile";

/**
 * Local catalog favorites for "CursorX Originals" (wishlist).
 *
 * Distinct from installed-pack favorites (which live in the backend): this
 * lets users bookmark Originals they have not installed yet. Stored in
 * localStorage under a per-account key so each signed-in Google account (and
 * the guest) keeps its own wishlist.
 */

function storageKey(): string {
  return `cursorx:originals:favorites:${accountScopeKey()}`;
}

function readStored(): string[] {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function persist(favorites: string[]): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(favorites));
  } catch {
    /* storage may be unavailable; the in-memory set still works */
  }
}

interface OriginalsState {
  favorites: string[];
  toggleFavorite: (slug: string) => void;
  /** re-reads the wishlist for the currently active account */
  reloadFavorites: () => void;
}

export const useOriginalsStore = create<OriginalsState>((set) => ({
  favorites: readStored(),
  toggleFavorite: (slug) =>
    set((s) => {
      const favorites = s.favorites.includes(slug)
        ? s.favorites.filter((f) => f !== slug)
        : [...s.favorites, slug];
      persist(favorites);
      return { favorites };
    }),
  reloadFavorites: () => set({ favorites: readStored() }),
}));
