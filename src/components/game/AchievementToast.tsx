import { useEffect, useRef } from "react";
import { useGameStore } from "@/store/game";
import { useToastStore } from "@/store/toast";
import { getAchievement } from "@/game/achievements";

/**
 * Watches the achievement ledger and surfaces newly unlocked achievements
 * as toasts, no matter where they were earned (clicker, cases, minutes…).
 */
export function AchievementToast() {
  const achievements = useGameStore((s) => s.achievements);
  const toast = useToastStore((s) => s.toast);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!known.current) {
      known.current = new Set(Object.keys(achievements));
      return;
    }
    for (const id of Object.keys(achievements)) {
      if (!known.current.has(id)) {
        known.current.add(id);
        const def = getAchievement(id);
        if (def) {
          toast("success", `Achievement unlocked — ${def.name}`, def.description, { duration: 5200 });
        }
      }
    }
  }, [achievements, toast]);

  return null;
}
