import type { CaseDef, CaseKind, CaseOdds, GameItem, GameRarity } from "@/game/types";
import { GAME_RARITY_ORDER, typedItemPool } from "@/game/catalog";

/**
 * Case definitions. Odds are fixed per case and always sum to 100%.
 * Rarity of an item never changes — only the odds differ per case.
 *
 * Every case is strictly typed: a Cursor Case only ever drops cursors and a
 * Frame Case only ever drops profile frames. The two reward families never
 * mix inside a single crate.
 */

export const CURSOR_CASES: CaseDef[] = [
  {
    id: "cursor-rare-case",
    name: "Rare Cursor Case",
    kind: "cursor",
    tagline: "Starter crate for cursor hunters",
    description:
      "The everyday crate. Cheap enough to farm, with a faint whisper of legendary that keeps you clicking. Cursor rewards only.",
    priceMinutes: 500,
    priceCoins: 5000,
    odds: { common: 70, rare: 25, epic: 4.9999, legendary: 0.0001, limited: 0 },
    palette: { from: "#0c4a6e", to: "#082f49", glow: "#38bdf8" },
  },
  {
    id: "cursor-epic-case",
    name: "Epic Cursor Case",
    kind: "cursor",
    tagline: "Where cursor collections get serious",
    description:
      "A premium cursor crate that almost always pays out Epic or better — and sometimes, once in a blue moon, gold.",
    priceMinutes: 2500,
    priceCoins: 25000,
    odds: { rare: 50, epic: 49.5, legendary: 0.5, common: 0, limited: 0 },
    palette: { from: "#4c1d95", to: "#2e1065", glow: "#a78bfa" },
  },
  {
    id: "cursor-legendary-case",
    name: "Legendary Cursor Case",
    kind: "cursor",
    tagline: "The endgame cursor vault",
    description:
      "The ultimate cursor crate. A fifth of every open is a Limited exclusive, and a guaranteed Epic floor. No commons. No mercy.",
    priceMinutes: 10000,
    priceCoins: 100000,
    odds: { epic: 75, legendary: 5, limited: 20, common: 0, rare: 0 },
    palette: { from: "#b45309", to: "#3f0a0a", glow: "#fbbf24" },
  },
];

export const FRAME_CASES: CaseDef[] = [
  {
    id: "frame-rare-case",
    name: "Rare Frame Case",
    kind: "frame",
    tagline: "Starter crate for frame collectors",
    description:
      "The everyday crate for profile frames. Cheap enough to farm, with a faint whisper of legendary that keeps you clicking. Frame rewards only.",
    priceMinutes: 500,
    priceCoins: 5000,
    odds: { common: 70, rare: 25, epic: 4.9999, legendary: 0.0001, limited: 0 },
    palette: { from: "#3b0764", to: "#200335", glow: "#e879f9" },
  },
  {
    id: "frame-epic-case",
    name: "Epic Frame Case",
    kind: "frame",
    tagline: "Where frame collections get serious",
    description:
      "A premium frame crate that almost always pays out Epic or better — and sometimes, once in a blue moon, gold.",
    priceMinutes: 2500,
    priceCoins: 25000,
    odds: { rare: 50, epic: 49.5, legendary: 0.5, common: 0, limited: 0 },
    palette: { from: "#701a75", to: "#2a0a33", glow: "#f472b6" },
  },
  {
    id: "frame-legendary-case",
    name: "Legendary Frame Case",
    kind: "frame",
    tagline: "The endgame frame vault",
    description:
      "The ultimate frame crate. A fifth of every open is a Limited exclusive, and a guaranteed Epic floor. No commons. No mercy.",
    priceMinutes: 10000,
    priceCoins: 100000,
    odds: { epic: 75, legendary: 5, limited: 20, common: 0, rare: 0 },
    palette: { from: "#9d174d", to: "#3f0a2e", glow: "#f472b6" },
  },
];

/** All cases, grouped by reward family. */
export const CASES: CaseDef[] = [...CURSOR_CASES, ...FRAME_CASES];

export function getCase(id: string): CaseDef | undefined {
  return CASES.find((c) => c.id === id);
}

/** Helper for iterating the two reward families in a stable order. */
export const CASE_KINDS: CaseKind[] = ["cursor", "frame"];

/** Human label for a case's reward family, e.g. "Cursor Case". */
export function caseKindLabel(kind: CaseKind): string {
  return kind === "cursor" ? "Cursor Case" : "Frame Case";
}

/**
 * Rolls a rarity tier for a case opening, applying the Luck upgrade as a
 * re-weighting that pushes odds toward the rarer tiers.
 */
export function rollRarity(caseDef: CaseDef, luckLevel: number): GameRarity {
  const w: CaseOdds = { ...caseDef.odds };

  w.common *= Math.max(0, 1 - luckLevel * 0.012);
  w.rare *= 1 + luckLevel * 0.006;
  w.epic *= 1 + luckLevel * 0.012;
  w.legendary *= 1 + luckLevel * 0.024;
  w.limited *= 1 + luckLevel * 0.024;

  const total = w.common + w.rare + w.epic + w.legendary + w.limited;

  let roll = Math.random() * total;
  for (const r of GAME_RARITY_ORDER) {
    roll -= w[r];
    if (roll < 0) return r;
  }
  return "common";
}

/**
 * Picks the concrete reward for a case: first a rarity tier, then a random
 * member of the case's own reward family at that rarity. A case can never
 * cross families — a Cursor Case always returns a cursor, a Frame Case always
 * returns a profile frame. If the rolled (kind, rarity) pool is somehow empty
 * it gracefully falls back to another rarity of the same family so a case
 * never fails to pay out.
 */
export function rollItem(caseDef: CaseDef, luckLevel: number): GameItem {
  const rarity = rollRarity(caseDef, luckLevel);

  const tryPick = (r: GameRarity): GameItem | undefined => {
    const pool = typedItemPool(caseDef.kind, r);
    if (pool.length === 0) return undefined;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const direct = tryPick(rarity);
  if (direct) return direct;

  for (const r of GAME_RARITY_ORDER) {
    const item = tryPick(r);
    if (item) return item;
  }
  return typedItemPool(caseDef.kind, "common")[0];
}

/** Human-readable odds line, e.g. "70% · 25% · 5%" (non-zero tiers only). */
export function oddsSummary(caseDef: CaseDef): { rarity: GameRarity; pct: number }[] {
  return GAME_RARITY_ORDER.filter((r) => caseDef.odds[r] > 0)
    .map((r) => ({ rarity: r, pct: caseDef.odds[r] }))
    .sort((a, b) => b.pct - a.pct);
}

/**
 * A representative item of each droppable rarity for a case's reward family —
 * used as the "possible rewards" preview on case cards and the store.
 */
export function rewardPreview(caseDef: CaseDef): GameItem[] {
  const preview: GameItem[] = [];
  for (const { rarity } of oddsSummary(caseDef)) {
    const pool = typedItemPool(caseDef.kind, rarity);
    if (pool.length > 0) preview.push(pool[0]);
  }
  return preview;
}