import { cn } from "@/lib/utils";
import type { Rarity } from "@/lib/types";
import { rarityInfo } from "@/lib/rarity";

/** Game-cosmetic style rarity badge shown on CursorX Originals cards. */
export function RarityBadge({
  rarity,
  className,
}: {
  rarity: Rarity;
  className?: string;
}) {
  const info = rarityInfo(rarity);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]",
        info.border,
        info.bg,
        info.text,
        className,
      )}
    >
      <span
        className="size-1 rounded-full"
        style={{ background: info.glow[1] }}
      />
      {info.short}
    </span>
  );
}
