import {
  Sparkles,
  Lock,
  Gamepad2,
  PackageOpen,
  Crown,
  Library,
  MousePointer2,
  Coins,
  MousePointerClick,
  Boxes,
  Flame,
  Clock,
  Hourglass,
  Moon,
  CalendarCheck,
  Flag,
  Play,
  Heart,
  Medal,
} from "lucide-react";
import { ACHIEVEMENTS } from "@/game/achievements";
import { cn } from "@/lib/utils";
import type { GameSnapshot } from "@/game/types";

const ACHIEVE_ICONS: Record<string, typeof Sparkles> = {
  Sparkles,
  Gamepad2,
  PackageOpen,
  Crown,
  Library,
  MousePointer2,
  Coins,
  MousePointerClick,
  Boxes,
  Flame,
  Clock,
  Hourglass,
  Moon,
  CalendarCheck,
  Flag,
  Play,
  Heart,
  Medal,
};

/**
 * The shared achievement gallery. Rendered on both the Arcade and Profile
 * pages so every achievement (clicker, cases, playtime, launches…) lives in
 * exactly one catalog and one place.
 */
export function AchievementGrid({
  unlockedAt,
  snapshot,
}: {
  unlockedAt: Record<string, number>;
  snapshot: GameSnapshot;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {ACHIEVEMENTS.map((a) => {
        const unlocked = unlockedAt[a.id];
        const Icon = ACHIEVE_ICONS[a.icon] ?? Sparkles;
        const progress = a.progress(snapshot);
        return (
          <div
            key={a.id}
            className={cn(
              "flex flex-col gap-2 rounded-xl border p-3.5 transition-colors",
              unlocked
                ? "border-amber-400/30 bg-amber-400/5"
                : "border-border-subtle bg-surface/30 opacity-75",
            )}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                  unlocked ? "bg-amber-400/15" : "bg-surface-hover",
                )}
              >
                {unlocked ? (
                  <Icon className="size-4 text-amber-300" />
                ) : (
                  <Lock className="size-3.5 text-fg-500" />
                )}
              </div>
              <div className="min-w-0">
                <span
                  className={cn(
                    "block truncate text-[13px] font-semibold tracking-tight",
                    unlocked ? "text-amber-100" : "text-fg-200",
                  )}
                >
                  {a.name}
                </span>
                <span className="block truncate text-[10px] text-fg-500">
                  {unlocked ? `Unlocked ${new Date(unlocked).toLocaleDateString()}` : "Locked"}
                </span>
              </div>
            </div>
            <p className="line-clamp-2 text-[11px] leading-snug text-fg-500">{a.description}</p>
            <span
              className={cn(
                "mt-auto truncate font-mono text-[10px]",
                unlocked ? "text-emerald-300" : "text-fg-600",
              )}
            >
              {unlocked ? "✓ COMPLETE" : progress}
            </span>
          </div>
        );
      })}
    </div>
  );
}
