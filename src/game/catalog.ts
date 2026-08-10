import { MANIFEST } from "@/game/manifest.generated";
import type {
  GameCursor,
  GameItem,
  GameRarity,
  ItemType,
  ProfileFrame,
} from "@/game/types";

/**
 * CursorX Arcade — item catalog.
 *
 * The catalog is 100% data-driven: every cursor and profile frame is derived
 * from the PNG files in `public/cursors/` and `public/profile-frames/` via
 * `scripts/generate-catalog.mjs` (which runs on `predev`/`prebuild`). Rarity,
 * name and palette are stable hashes of the source file name, so a cursor
 * always looks and ranks the same everywhere.
 */

export interface GameRarityMeta {
  id: GameRarity;
  label: string;
  short: string;
  text: string;
  border: string;
  bg: string;
  /** hex gradient used for glows / particles */
  glow: [string, string];
}

export const GAME_RARITIES: Record<GameRarity, GameRarityMeta> = {
  common: {
    id: "common",
    label: "Common",
    short: "COMMON",
    text: "text-slate-400",
    border: "border-slate-500/40",
    bg: "bg-slate-500/10",
    glow: ["#94a3b8", "#475569"],
  },
  rare: {
    id: "rare",
    label: "Rare",
    short: "RARE",
    text: "text-sky-300",
    border: "border-sky-400/50",
    bg: "bg-sky-400/10",
    glow: ["#38bdf8", "#0369a1"],
  },
  epic: {
    id: "epic",
    label: "Epic",
    short: "EPIC",
    text: "text-violet-300",
    border: "border-violet-400/50",
    bg: "bg-violet-400/10",
    glow: ["#a78bfa", "#7c3aed"],
  },
  legendary: {
    id: "legendary",
    label: "Legendary",
    short: "LEGENDARY",
    text: "text-amber-300",
    border: "border-amber-400/60",
    bg: "bg-amber-400/10",
    glow: ["#fbbf24", "#d97706"],
  },
  limited: {
    id: "limited",
    label: "Limited",
    short: "LIMITED",
    text: "text-fuchsia-300",
    border: "border-fuchsia-400/60",
    bg: "bg-fuchsia-500/10",
    glow: ["#e879f9", "#a21caf"],
  },
};

export const GAME_RARITY_ORDER: GameRarity[] = ["common", "rare", "epic", "legendary", "limited"];

export function gameRarityMeta(rarity: GameRarity): GameRarityMeta {
  return GAME_RARITIES[rarity] ?? GAME_RARITIES.common;
}

/* ------------------------------------------------------------------ */
/* Manifest-derived collections                                        */
/* ------------------------------------------------------------------ */

function toCursor(m: (typeof MANIFEST)[number]): GameCursor {
  return {
    id: m.id,
    name: m.name,
    tagline: m.tagline,
    description: m.description,
    rarity: m.rarity,
    type: "cursor",
    image: m.image,
    palette: m.palette,
    limited: m.limited,
  };
}

function toFrame(m: (typeof MANIFEST)[number]): ProfileFrame {
  return {
    id: m.id,
    name: m.name,
    tagline: m.tagline,
    description: m.description,
    rarity: m.rarity,
    type: "frame",
    image: m.image,
    palette: m.palette,
    limited: m.limited,
    w: m.w,
    h: m.h,
    holeX: m.holeX,
    holeY: m.holeY,
  };
}

export const CURSORS: GameCursor[] = MANIFEST.filter((m) => m.type === "cursor").map(toCursor);
export const PROFILE_FRAMES: ProfileFrame[] = MANIFEST.filter((m) => m.type === "frame").map(toFrame);

export const ITEMS: GameItem[] = [...CURSORS, ...PROFILE_FRAMES];

export const CURSOR_TOTAL = CURSORS.length;
export const FRAME_TOTAL = PROFILE_FRAMES.length;
export const ITEM_TOTAL = CURSOR_TOTAL + FRAME_TOTAL;

export function getItem(id: string): GameItem | undefined {
  return ITEMS.find((i) => i.id === id);
}

export function getItemById(id: string): GameItem | undefined {
  return ITEMS.find((i) => i.id === id);
}

/** All items of a given rarity (both cursors and frames). */
export function itemPool(rarity: GameRarity): GameItem[] {
  return ITEMS.filter((i) => i.rarity === rarity);
}

/** All items of a given (type, rarity) — the pool a case roll draws from. */
export function typedItemPool(type: ItemType, rarity: GameRarity): GameItem[] {
  return ITEMS.filter((i) => i.type === type && i.rarity === rarity);
}

export function getItemRarity(id: string): GameRarity {
  return ITEMS.find((i) => i.id === id)?.rarity ?? "common";
}

export function getItemType(id: string): ItemType {
  return ITEMS.find((i) => i.id === id)?.type ?? "cursor";
}

export function isLimitedId(id: string): boolean {
  return ITEMS.some((i) => i.id === id && i.rarity === "limited");
}

/* ------------------------------------------------------------------ */
/* Cursor-only helpers (kept for cursor-specific UI)                   */
/* ------------------------------------------------------------------ */

export function getCursor(id: string): GameCursor | undefined {
  return CURSORS.find((c) => c.id === id);
}

export function cursorPool(rarity: GameRarity): GameCursor[] {
  return CURSORS.filter((c) => c.rarity === rarity);
}

export function getCursorById(id: string): GameCursor | undefined {
  return CURSORS.find((c) => c.id === id);
}

export function isLimited(id: string): boolean {
  return CURSORS.some((c) => c.id === id && c.limited);
}

export const LIMITED_CURSORS: GameCursor[] = CURSORS.filter((c) => c.limited);
export const LIMITED_ITEMS: GameItem[] = ITEMS.filter((i) => i.limited);

/* ------------------------------------------------------------------ */
/* Frame helpers                                                       */
/* ------------------------------------------------------------------ */

export function getFrame(id: string): ProfileFrame | undefined {
  return PROFILE_FRAMES.find((f) => f.id === id);
}

export function framePool(rarity: GameRarity): ProfileFrame[] {
  return PROFILE_FRAMES.filter((f) => f.rarity === rarity);
}