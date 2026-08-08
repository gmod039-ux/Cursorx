import { useMemo } from "react";
import { useGameStore } from "@/store/game";
import { useProgressionStore } from "@/store/progression";
import { getCursor } from "@/game/catalog";
import type { GameSnapshot } from "@/game/types";

/**
 * Builds the read-only achievement snapshot reactively from the game store and
 * the backend progression store. Shared by every page that renders
 * achievement progress (Arcade and Profile) so the data stays coherent.
 */
export function useGameSnapshot(): GameSnapshot {
  const minutes = useGameStore((s) => s.minutes);
  const coins = useGameStore((s) => s.coins);
  const totalCoinsEarned = useGameStore((s) => s.totalCoinsEarned);
  const totalClicks = useGameStore((s) => s.totalClicks);
  const casesOpened = useGameStore((s) => s.casesOpened);
  const owned = useGameStore((s) => s.owned);
  const bestCombo = useGameStore((s) => s.stats.bestCombo);
  const coinsSpent = useGameStore((s) => s.stats.coinsSpent);
  const minutesSpent = useGameStore((s) => s.stats.minutesSpent);
  const upgrades = useGameStore((s) => s.upgrades);
  const playtimeSeconds = useProgressionStore((s) => s.playtimeSeconds);
  const launches = useProgressionStore((s) => s.launches);

  return useMemo(() => {
    const legendaryOwned = owned.filter((o) => getCursor(o.id).rarity === "legendary").length;
    const limitedOwned = owned.filter((o) => getCursor(o.id).rarity === "limited").length;
    return {
      minutes,
      coins,
      totalCoinsEarned,
      totalClicks,
      casesOpened,
      ownedCount: owned.length,
      legendaryOwned,
      limitedOwned,
      bestCombo,
      coinsSpent,
      minutesSpent,
      playtimeSeconds,
      launches,
      upgradeLevel: (id) => upgrades[id] ?? 0,
    };
  }, [
    minutes,
    coins,
    totalCoinsEarned,
    totalClicks,
    casesOpened,
    owned,
    bestCombo,
    coinsSpent,
    minutesSpent,
    upgrades,
    playtimeSeconds,
    launches,
  ]);
}
