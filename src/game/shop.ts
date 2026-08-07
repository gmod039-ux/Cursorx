import type { UpgradeDef, UpgradeId } from "@/game/types";

/**
 * Coin Clicker shop upgrades. Levels are permanent and persist with the save.
 */

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  cursorPower: {
    id: "cursorPower",
    name: "Cursor Power",
    description: "Every tap of CLICK TO EARN is worth more coins.",
    effect: (level) => `+${level} coins / click`,
    baseCost: 50,
    costGrowth: 1.7,
    maxLevel: 25,
  },
  autoClicker: {
    id: "autoClicker",
    name: "Auto Clicker",
    description: "A drone that farms coins passively while you browse.",
    effect: (level) => `+${level * 10} coins / min`,
    baseCost: 200,
    costGrowth: 1.85,
    maxLevel: 20,
  },
  luck: {
    id: "luck",
    name: "Luck Upgrade",
    description: "Reweights case odds toward Epic, Legendary and Limited drops.",
    effect: (level) => `+${level * 2.4}% rare luck`,
    baseCost: 500,
    costGrowth: 2.05,
    maxLevel: 15,
  },
};

export function upgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

/** Coins earned per manual click at a given Cursor Power level. */
export function coinsPerClick(cursorPowerLevel: number): number {
  return 1 + cursorPowerLevel;
}

/** Combo multiplier for a given combo count (caps out). */
export function comboMultiplier(combo: number): number {
  return 1 + Math.min(Math.floor(combo / 50), 10);
}

/** Passive coins per second at a given Auto Clicker level. */
export function autoCoinsPerSecond(autoClickerLevel: number): number {
  return (autoClickerLevel * 10) / 60;
}
