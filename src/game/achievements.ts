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
  {
    id: "first_launch",
    name: "Officially Onboarded",
    description: "Launch CursorX for the very first time.",
    icon: "Play",
    progress: (s) => `${Math.min(s.launches, 1)} / 1 launch`,
  },
  {
    id: "hour_marked",
    name: "Hour Marked",
    description: "Keep CursorX running for a full hour.",
    icon: "Hourglass",
    progress: (s) => `${formatSeconds(s.playtimeSeconds, 3600)} / 1 hour of playtime`,
  },
  {
    id: "five_hours",
    name: "Night Owl",
    description: "Bank 5 hours of total playtime.",
    icon: "Moon",
    progress: (s) => `${formatSeconds(s.playtimeSeconds, 5 * 3600)} / 5 hours of playtime`,
  },
  {
    id: "day_runner",
    name: "A Full Day",
    description: "Spend a full 24 hours inside CursorX.",
    icon: "CalendarCheck",
    progress: (s) => `${formatSeconds(s.playtimeSeconds, 24 * 3600)} / 24 hours of playtime`,
  },
  {
    id: "week_warrior",
    name: "Weekend Warrior",
    description: "Reach 100 hours of total playtime.",
    icon: "Flag",
    progress: (s) => `${formatSeconds(s.playtimeSeconds, 100 * 3600)} / 100 hours of playtime`,
  },
  {
    id: "loyalist",
    name: "Loyalist",
    description: "Launch CursorX 10 times.",
    icon: "Heart",
    progress: (s) => `${Math.min(s.launches, 10)} / 10 launches`,
  },
  {
    id: "seasoned",
    name: "Seasoned",
    description: "Launch CursorX 50 times.",
    icon: "Medal",
    progress: (s) => `${Math.min(s.launches, 50)} / 50 launches`,
  },
];

function formatSeconds(seconds: number, target: number): string {
  const shown = Math.min(Math.floor(seconds / 3600), Math.floor(target / 3600));
  return `${shown} / ${Math.floor(target / 3600)}`;
}

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
