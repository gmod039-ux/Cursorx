/** Game-side rarity tiers. Rarity of a cursor is permanent — only the drop
 *  chances differ per case type. */
export type GameRarity = "common" | "rare" | "epic" | "legendary" | "limited";

/** Decorative motif rendered inside the cursor artwork. */
export type MotifId =
  | "dragon"
  | "blade"
  | "ghost"
  | "bolt"
  | "galaxy"
  | "moon"
  | "crystal"
  | "phantom"
  | "wolf"
  | "frost"
  | "flame"
  | "hacker"
  | "phoenix"
  | "glitch"
  | "eye"
  | "matter"
  | "titan"
  | "ai"
  | "blackhole"
  | "orbit"
  | "wings"
  | "ring"
  | "spark"
  | "grid"
  | "trail"
  | "halo"
  | "star"
  | "swirl"
  | "shard";

/** A single collectible cursor in the game catalog. */
export interface GameCursor {
  /** stable catalog slug, e.g. "game-cyber-dragon" */
  id: string;
  name: string;
  tagline: string;
  description: string;
  rarity: GameRarity;
  /** card gradient palette */
  palette: { from: string; to: string; glow: string };
  motif: MotifId;
  /** true for the 20 exclusive Limited cursors */
  limited?: boolean;
}

/** One owned copy of a cursor (duplicates stack, e.g. for trade-downs). */
export interface OwnedCursor {
  id: string;
  obtainedAt: number;
  dupes: number;
}

export interface CaseOdds {
  common: number;
  rare: number;
  epic: number;
  legendary: number;
  limited: number;
}

export type PayMethod = "minutes" | "coins";

export interface CaseDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  priceMinutes: number;
  priceCoins: number;
  odds: CaseOdds;
  palette: { from: string; to: string; glow: string };
}

export type UpgradeId = "cursorPower" | "autoClicker" | "luck";

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  /** short stat line shown on the card, e.g. "+10 coins/click" */
  effect: (level: number) => string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
}

export interface DailyReward {
  day: number;
  kind: "coins" | "case" | "limited";
  amount?: number;
  caseId?: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  /** lucide icon name resolved in the UI */
  icon: string;
  /** progress hint shown next to the achievement */
  progress: (s: GameSnapshot) => string;
}

/** Minimal read-only projection used for achievement progress strings. */
export interface GameSnapshot {
  minutes: number;
  coins: number;
  totalCoinsEarned: number;
  totalClicks: number;
  casesOpened: number;
  ownedCount: number;
  legendaryOwned: number;
  limitedOwned: number;
  bestCombo: number;
  coinsSpent: number;
  minutesSpent: number;
  upgradeLevel: (id: UpgradeId) => number;
  /** total wall-clock seconds CursorX has been running for this profile */
  playtimeSeconds: number;
  /** number of times the app has been launched for this profile */
  launches: number;
}
