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
    effect: (level) => `${autoClicksPerSecond(level)} auto clicks / sec`,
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

/**
 * Auto clicks per second at a given Auto Clicker level. Scaled quadratically so
 * each level feels meaningfully faster: Lv 1 ≈ 5 CPS, Lv 10 ≈ 90 CPS,
 * Lv 20 ≈ 270 CPS.
 */
export function autoClicksPerSecond(autoClickerLevel: number): number {
  return Math.round(autoClickerLevel * 4 * (1 + autoClickerLevel * 0.12));
}

/**
 * Passive coins per second from the Auto Clicker. Each auto click is worth
 * `coinsPerClick` at your current Cursor Power, so both upgrades compound.
 */
export function autoCoinsPerSecond(
  autoClickerLevel: number,
  cursorPowerLevel: number,
): number {
  return autoClicksPerSecond(autoClickerLevel) * coinsPerClick(cursorPowerLevel);
}
