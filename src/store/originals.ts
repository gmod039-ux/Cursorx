import { create } from "zustand";

/**
 * Local catalog favorites for "CursorX Originals" (wishlist).
 *
 * Distinct from installed-pack favorites (which live in the backend): this
 * lets users bookmark Originals they have not installed yet. Stored in
 * localStorage; a future marketplace can migrate this to a server-backed
 * wishlist without touching pack favorites.
 */

const STORAGE_KEY = "cursorx:originals:favorites";

function readStored(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

interface OriginalsState {
  favorites: string[];
  toggleFavorite: (slug: string) => void;
}

export const useOriginalsStore = create<OriginalsState>((set) => ({
  favorites: readStored(),
  toggleFavorite: (slug) =>
    set((s) => {
      const favorites = s.favorites.includes(slug)
        ? s.favorites.filter((f) => f !== slug)
        : [...s.favorites, slug];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
      } catch {
        /* storage may be unavailable; the in-memory set still works */
      }
      return { favorites };
    }),
}));
