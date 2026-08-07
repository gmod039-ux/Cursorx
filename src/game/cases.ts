import type { CaseDef, CaseOdds, GameRarity } from "@/game/types";
import { GAME_RARITY_ORDER } from "@/game/catalog";

/**
 * Case definitions. Odds are fixed per case and always sum to 100%.
 * Rarity of a cursor never changes — only the odds differ per case.
 */

export const CASES: CaseDef[] = [
  {
    id: "rare-case",
    name: "Rare Case",
    tagline: "Starter crate with a lottery ticket",
    description:
      "The everyday crate. Cheap enough to farm, with a faint whisper of legendary that keeps you clicking.",
    priceMinutes: 500,
    priceCoins: 5000,
    odds: { common: 70, rare: 25, epic: 4.9999, legendary: 0.0001, limited: 0 },
    palette: { from: "#0c4a6e", to: "#082f49", glow: "#38bdf8" },
  },
  {
    id: "epic-case",
    name: "Epic Case",
    tagline: "Where collections get serious",
    description:
      "A premium crate that almost always pays out Epic or better — and sometimes, once in a blue moon, gold.",
    priceMinutes: 2500,
    priceCoins: 25000,
    odds: { rare: 50, epic: 49.5, legendary: 0.5, common: 0, limited: 0 },
    palette: { from: "#4c1d95", to: "#2e1065", glow: "#a78bfa" },
  },
  {
    id: "legendary-case",
    name: "Legendary Case",
    tagline: "The endgame vault",
    description:
      "The ultimate crate. A fifth of every open is a Limited exclusive, and a guaranteed Epic floor. No commons. No mercy.",
    priceMinutes: 10000,
    priceCoins: 100000,
    odds: { epic: 75, legendary: 5, limited: 20, common: 0, rare: 0 },
    palette: { from: "#b45309", to: "#3f0a0a", glow: "#fbbf24" },
  },
];

export function getCase(id: string): CaseDef | undefined {
  return CASES.find((c) => c.id === id);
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

  const total =
    w.common + w.rare + w.epic + w.legendary + w.limited;

  let roll = Math.random() * total;
  for (const r of GAME_RARITY_ORDER) {
    roll -= w[r];
    if (roll < 0) return r;
  }
  return "common";
}

/** Human-readable odds line, e.g. "70% · 25% · 5%" (non-zero tiers only). */
export function oddsSummary(caseDef: CaseDef): { rarity: GameRarity; pct: number }[] {
  return GAME_RARITY_ORDER.filter((r) => caseDef.odds[r] > 0)
    .map((r) => ({ rarity: r, pct: caseDef.odds[r] }))
    .sort((a, b) => b.pct - a.pct);
}
