/** Game-side rarity tiers. Rarity of an item is permanent — only the drop
 *  chances differ per case type. */
export type GameRarity = "common" | "rare" | "epic" | "legendary" | "limited";

/** The two collectible item families in the Arcade. */
export type ItemType = "cursor" | "frame";

/** Shared shape for every collectible item (cursor or profile frame). */
interface GameItemBase {
  /** stable catalog slug, e.g. "game-cyber-dragon" */
  id: string;
  name: string;
  tagline: string;
  description: string;
  rarity: GameRarity;
  /** card gradient palette */
  palette: { from: string; to: string; glow: string };
  /** true for Limited-exclusive items */
  limited?: boolean;
}

/** A single collectible cursor in the game catalog. */
export interface GameCursor extends GameItemBase {
  type: "cursor";
  /** public PNG asset path, e.g. "/cursors/item-13-rare.png" */
  image: string;
}

/** A single collectible profile avatar frame in the game catalog. */
export interface ProfileFrame extends GameItemBase {
  type: "frame";
  /** public PNG asset path, e.g. "/profile-frames/item-01-legendary.png" */
  image: string;
  /** Intrinsic PNG size + transparent-center fractions (of width/height).
   *  The frame overlay uses these to scale the PNG so its open center hugs
   *  the avatar square exactly (aspect ratio is preserved). */
  w?: number;
  h?: number;
  holeX?: number;
  holeY?: number;
}

/** Any collectible item a case can drop. */
export type GameItem = GameCursor | ProfileFrame;

/** One owned copy of an item (duplicates stack, e.g. for trade-downs). */
export interface OwnedItem {
  id: string;
  type: ItemType;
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

/** A case is locked to one reward family — either cursors or profile frames. */
export type CaseKind = ItemType;

export interface CaseDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  /**
   * Reward family this case can pay out. A Cursor Case drops only cursors and
   * a Frame Case drops only profile frames — the two families never mix.
   */
  kind: CaseKind;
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