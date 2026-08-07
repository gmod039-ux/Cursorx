import { cn } from "@/lib/utils";
import { gameRarityMeta } from "@/game/catalog";
import type { GameRarity } from "@/game/types";

/** Rarity chip for the Arcade game (5 tiers incl. Limited). */
export function RarityChip({
  rarity,
  className,
  withLabel = false,
}: {
  rarity: GameRarity;
  className?: string;
  withLabel?: boolean;
}) {
  const info = gameRarityMeta(rarity);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em]",
        info.border,
        info.bg,
        info.text,
        className,
      )}
    >
      <span className="size-1 rounded-full" style={{ background: info.glow[0] }} />
      {withLabel ? info.label : info.short}
    </span>
  );
}
