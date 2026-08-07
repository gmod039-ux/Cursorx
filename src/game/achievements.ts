import type { AchievementDef } from "@/game/types";

/**
 * Achievement definitions. Predicates live in the game store
 * (`src/store/game.ts`); these supply display metadata + progress text.
 */

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_case",
    name: "First Case",
    description: "Open your very first case.",
    icon: "PackageOpen",
    progress: (s) => `${Math.min(s.casesOpened, 1)} / 1 cases opened`,
  },
  {
    id: "first_legendary",
    name: "First Legendary",
    description: "Unlock your first Legendary-rarity cursor.",
    icon: "Crown",
    progress: (s) => `${Math.min(s.legendaryOwned, 1)} / 1 legendary`,
  },
  {
    id: "first_limited",
    name: "Rare Beyond Measure",
    description: "Unlock your first Limited edition cursor.",
    icon: "Sparkles",
    progress: (s) => `${Math.min(s.limitedOwned, 1)} / 1 limited`,
  },
  {
    id: "collector",
    name: "Collector",
    description: "Own 10 unique cursors in your collection.",
    icon: "Library",
    progress: (s) => `${Math.min(s.ownedCount, 10)} / 10 owned`,
  },
  {
    id: "cursor_master",
    name: "Cursor Master",
    description: "Own 50 unique cursors — a quarter of the entire set.",
    icon: "MousePointer2",
    progress: (s) => `${Math.min(s.ownedCount, 50)} / 50 owned`,
  },
  {
    id: "millionaire",
    name: "Millionaire",
    description: "Earn 1,000,000 coins in total across all clicks.",
    icon: "Coins",
    progress: (s) => `${Math.min(s.totalCoinsEarned, 1_000_000)} / 1,000,000 coins`,
  },
  {
    id: "click_frenzy",
    name: "Click Frenzy",
    description: "Land 10,000 clicks on the Coin Clicker.",
    icon: "MousePointerClick",
    progress: (s) => `${Math.min(s.totalClicks, 10_000)} / 10,000 clicks`,
  },
  {
    id: "case_addict",
    name: "Case Addict",
    description: "Open 10 cases.",
    icon: "Boxes",
    progress: (s) => `${Math.min(s.casesOpened, 10)} / 10 cases`,
  },
  {
    id: "combo_king",
    name: "Combo King",
    description: "Reach a 200-click combo streak.",
    icon: "Flame",
    progress: (s) => `${Math.min(s.bestCombo, 200)} / 200 combo`,
  },
  {
    id: "time_lord",
    name: "Time Lord",
    description: "Bank 10,000 Minutes of active time.",
    icon: "Clock",
    progress: (s) => `${Math.min(s.minutes, 10_000)} / 10,000 minutes`,
  },
];

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
