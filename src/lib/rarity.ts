import type { Rarity } from "@/lib/types";

/** Rarity tier metadata, game-cosmetic style. */
export const RARITY_ORDER: Rarity[] = ["common", "rare", "epic", "legendary"];

export interface RarityInfo {
  id: Rarity;
  label: string;
  /** short uppercase label used on cards */
  short: string;
  /** tailwind text color class */
  text: string;
  /** tailwind border color class */
  border: string;
  /** tailwind background tint class */
  bg: string;
  /** hex colors for gradient accents */
  glow: [string, string];
}

export const RARITIES: Record<Rarity, RarityInfo> = {
  common: {
    id: "common",
    label: "Common",
    short: "COMMON",
    text: "text-fg-400",
    border: "border-fg-500/30",
    bg: "bg-fg-500/10",
    glow: ["#94a3b8", "#64748b"],
  },
  rare: {
    id: "rare",
    label: "Rare",
    short: "RARE",
    text: "text-sky-300",
    border: "border-sky-400/40",
    bg: "bg-sky-400/10",
    glow: ["#38bdf8", "#2563eb"],
  },
  epic: {
    id: "epic",
    label: "Epic",
    short: "EPIC",
    text: "text-violet-300",
    border: "border-violet-400/40",
    bg: "bg-violet-400/10",
    glow: ["#a78bfa", "#7c3aed"],
  },
  legendary: {
    id: "legendary",
    label: "Legendary",
    short: "LEGENDARY",
    text: "text-amber-300",
    border: "border-amber-400/50",
    bg: "bg-amber-400/10",
    glow: ["#fbbf24", "#f59e0b"],
  },
};

export function rarityInfo(rarity: Rarity): RarityInfo {
  return RARITIES[rarity] ?? RARITIES.common;
}
