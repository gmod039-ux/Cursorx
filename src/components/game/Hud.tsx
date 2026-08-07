import { MousePointer2, Clock3, Coins } from "lucide-react";
import { useGameStore } from "@/store/game";
import { useNavigationStore } from "@/store/navigation";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";
import { GameCursorArt } from "@/game/art";
import { getCursor } from "@/game/catalog";
import { cn } from "@/lib/utils";

/**
 * Persistent Arcade HUD — Minutes, Coins and the equipped cursor, shown
 * above every page like a launcher status bar.
 */
export function Hud({ className }: { className?: string }) {
  const minutes = useGameStore((s) => s.minutes);
  const coins = useGameStore((s) => s.coins);
  const equipped = useGameStore((s) => s.equipped);
  const combo = useGameStore((s) => s.stats.combo);
  const setView = useNavigationStore((s) => s.setView);

  const cursor = equipped ? getCursor(equipped) : null;

  return (
    <div
      className={cn(
        "relative z-20 flex h-11 shrink-0 items-center gap-2 border-b border-border-subtle bg-bg-900/70 px-4 backdrop-blur-xl",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-fg-500">
        <span className="text-accent-300">ARCADE</span>
      </div>

      <div className="mx-2 h-4 w-px bg-border-subtle" />

      {/* Minutes */}
      <div className="flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/10 px-3 py-1">
        <Clock3 className="size-3.5 text-sky-300" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300/80">
          Minutes
        </span>
        <AnimatedNumber value={minutes} className="text-[13px] font-bold text-sky-100" />
      </div>

      {/* Coins */}
      <div className="flex items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-1">
        <Coins className="size-3.5 text-amber-300" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
          Coins
        </span>
        <AnimatedNumber value={coins} className="text-[13px] font-bold text-amber-100" />
      </div>

      {/* Combo flame (only while active) */}
      {combo >= 10 && (
        <div className="flex items-center gap-1 rounded-lg border border-orange-400/30 bg-orange-500/10 px-2.5 py-1">
          <span className="text-sm leading-none">🔥</span>
          <span className="text-[12px] font-bold text-orange-200 tabular-nums">{combo}</span>
        </div>
      )}

      {/* Equipped */}
      <button
        onClick={() => setView("collection")}
        className="ml-auto flex h-8 items-center gap-2 rounded-lg border border-border-subtle bg-surface/50 px-2.5 transition-colors hover:border-accent-500/40 hover:bg-surface-hover"
        title={cursor ? `Equipped: ${cursor.name}` : "No cursor equipped yet"}
      >
        <MousePointer2 className="size-3.5 text-accent-300" />
        {cursor ? (
          <>
            <GameCursorArt cursor={cursor} size={24} className="-ml-1 -mr-1 drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]" />
            <span className="max-w-[140px] truncate text-[12px] font-medium text-fg-100">
              {cursor.name}
            </span>
          </>
        ) : (
          <span className="text-[11px] text-fg-400">None equipped</span>
        )}
      </button>
    </div>
  );
}
