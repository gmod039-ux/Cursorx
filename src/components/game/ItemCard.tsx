import { motion } from "framer-motion";
import { Check, Lock, Layers } from "lucide-react";
import { ItemArt } from "@/game/art";
import { CursorFx } from "@/components/game/CursorFx";
import { RarityChip } from "@/components/game/RarityChip";
import { cn, formatDate } from "@/lib/utils";
import type { GameItem, OwnedItem } from "@/game/types";

/** Art slot: renders the rarity animation for cursors, the plain PNG for frames. */
function CardArt({ item, size, className }: { item: GameItem; size: number; className?: string }) {
  if (item.type === "cursor") {
    return <CursorFx cursor={item} size={size} className={className} />;
  }
  return <ItemArt item={item} size={size} className={className} />;
}

/**
 * Collection card for a single game item (cursor or profile frame). Owned
 * cards show obtained date, duplicates, item type and an Equip action; locked
 * cards render a silhouette.
 */
export function ItemCard({
  item,
  owned,
  equipped,
  onEquip,
  onClick,
}: {
  item: GameItem;
  owned?: OwnedItem;
  equipped?: boolean;
  onEquip?: (id: string) => void;
  onClick?: (item: GameItem) => void;
}) {
  const isOwned = Boolean(owned);
  const rarity = item.rarity;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-xl border bg-surface/30 transition-all duration-200",
        isOwned
          ? "border-border-subtle hover:border-border-strong hover:shadow-lg hover:shadow-black/20"
          : "border-border-subtle/70 opacity-70 saturate-50",
      )}
    >
      {/* Art stage */}
      <button
        onClick={() => isOwned && onClick?.(item)}
        className={cn(
          "relative flex h-36 w-full items-center justify-center overflow-hidden p-4",
          !isOwned && "cursor-not-allowed",
        )}
        style={{
          background: `radial-gradient(120% 120% at 50% 0%, ${item.palette.from} 0%, ${item.palette.to} 100%)`,
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(120% 120% at 50% 0%, ${item.palette.from} 0%, ${item.palette.to} 100%)`,
          }}
        />
        <CardArt
          item={item}
          size={76}
          className={cn(
            "relative z-10",
            isOwned && "transition-transform duration-300 group-hover:scale-105",
            !isOwned && "blur-[1.5px] saturate-75",
          )}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(60% 60% at 50% 100%, color-mix(in srgb, ${item.palette.glow} 45%, transparent) 0%, transparent 70%)`,
          }}
        />
        {!isOwned && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/35">
            <Lock className="size-5 text-white/50" />
          </div>
        )}
        <RarityChip rarity={rarity} className="absolute right-2.5 top-2.5 z-20" />
        <span className="absolute left-2.5 top-2.5 z-20 rounded bg-black/45 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-fg-300">
          {item.type === "frame" ? "Frame" : "Cursor"}
        </span>
        {equipped && (
          <span className="absolute left-1/2 top-2.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
            <Check className="mr-0.5 inline size-3" /> Equipped
          </span>
        )}
        {owned && owned.dupes > 0 && (
          <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
            <Layers className="size-3" /> ×{owned.dupes + 1}
          </span>
        )}
      </button>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-[13px] font-semibold tracking-tight",
              isOwned ? "text-fg-100" : "text-fg-400",
            )}
          >
            {item.name}
          </span>
        </div>
        <span className="line-clamp-2 text-[11px] leading-snug text-fg-500">{item.tagline}</span>

        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <span className="text-[10px] text-fg-500">
            {isOwned && owned ? `Obtained ${formatDate(owned.obtainedAt)}` : "Not owned"}
          </span>
          {isOwned ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEquip?.(item.id);
              }}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all",
                equipped
                  ? "bg-accent-600/25 text-accent-300 ring-1 ring-inset ring-accent-500/40"
                  : "bg-accent-600 text-white shadow-sm shadow-accent-600/25 hover:bg-accent-500",
              )}
            >
              {equipped ? "Equipped" : "Equip"}
            </button>
          ) : (
            <span className="text-[10px] font-medium uppercase tracking-wider text-fg-600">
              Locked
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}