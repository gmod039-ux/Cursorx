import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Library, Search } from "lucide-react";
import { FRAME_TOTAL, CURSOR_TOTAL, ITEMS, ITEM_TOTAL, GAME_RARITY_ORDER, gameRarityMeta } from "@/game/catalog";
import { useGameStore } from "@/store/game";
import { ItemCard } from "@/components/game/ItemCard";
import { RarityChip } from "@/components/game/RarityChip";
import { CursorFx } from "@/components/game/CursorFx";
import { ItemArt } from "@/game/art";
import { cn } from "@/lib/utils";
import type { GameRarity, ItemType } from "@/game/types";

type Filter = "all" | "owned" | "missing";
type TypeFilter = "all" | ItemType;

export function CollectionPage() {
  const owned = useGameStore((s) => s.owned);
  const equippedCursor = useGameStore((s) => s.equippedCursor);
  const equippedFrame = useGameStore((s) => s.equippedFrame);
  const equipCursor = useGameStore((s) => s.equipCursor);
  const equipFrame = useGameStore((s) => s.equipFrame);
  const unequipCursor = useGameStore((s) => s.unequipCursor);
  const unequipFrame = useGameStore((s) => s.unequipFrame);

  const [filter, setFilter] = useState<Filter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [rarity, setRarity] = useState<GameRarity | "all">("all");
  const [query, setQuery] = useState("");

  const ownedMap = useMemo(() => new Map(owned.map((o) => [o.id, o])), [owned]);

  const counts = useMemo(() => {
    const c: Record<GameRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0, limited: 0 };
    for (const id of ownedMap.keys()) {
      const item = ITEMS.find((x) => x.id === id);
      if (item) c[item.rarity] += 1;
    }
    return c;
  }, [ownedMap]);

  const visible = useMemo(() => {
    let list = ITEMS;
    if (type !== "all") list = list.filter((it) => it.type === type);
    if (filter === "owned") list = list.filter((c) => ownedMap.has(c.id));
    if (filter === "missing") list = list.filter((c) => !ownedMap.has(c.id));
    if (rarity !== "all") list = list.filter((c) => c.rarity === rarity);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q));
    }
    return list;
  }, [filter, type, rarity, query, ownedMap]);

  const ownedCount = ownedMap.size;
  const progress = (ownedCount / ITEM_TOTAL) * 100;

  const equippedCursorItem = equippedCursor ? ITEMS.find((x) => x.id === equippedCursor) : undefined;
  const equippedFrameItem = equippedFrame ? ITEMS.find((x) => x.id === equippedFrame) : undefined;

  const rarityTotal: Record<GameRarity, number> = useMemo(() => {
    const t: Record<GameRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0, limited: 0 };
    for (const it of ITEMS) t[it.rarity] += 1;
    return t;
  }, []);

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl glass-card">
              <Library className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Collection</h1>
            <span className="font-mono text-[13px] font-bold text-fg-300">
              {ownedCount} / {ITEM_TOTAL}
            </span>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Every cursor and profile frame you've ever pulled from a case. Rarity is
            permanent — this is your loot ledger.
          </p>
        </div>
      </div>

      {/* Progress + stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="glass-card flex flex-col gap-2.5 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-fg-500">
              Collection progress
            </span>
            <span className="font-mono text-[13px] font-bold text-accent-300">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-hover">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent-500 via-violet-glow to-cyan-glow"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {GAME_RARITY_ORDER.map((r) => {
              const meta = gameRarityMeta(r);
              return (
                <div key={r} className="flex flex-col gap-1 rounded-lg border border-border-subtle bg-surface/40 px-3 py-2">
                  <span className={cn("text-[9px] font-bold uppercase tracking-widest", meta.text)}>
                    {meta.short}
                  </span>
                  <span className="font-mono text-[13px] font-bold text-fg-100">
                    {counts[r]} <span className="text-[10px] font-medium text-fg-500">/ {rarityTotal[r]}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-2.5 text-[11px]">
            <span className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/40 px-2.5 py-1 font-medium text-fg-400">
              Cursors <b className="font-mono text-fg-200">{ITEMS.filter((i) => i.type === "cursor" && ownedMap.has(i.id)).length}</b>{" "}
              <span className="text-fg-600">/ {CURSOR_TOTAL}</span>
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/40 px-2.5 py-1 font-medium text-fg-400">
              Frames <b className="font-mono text-fg-200">{ITEMS.filter((i) => i.type === "frame" && ownedMap.has(i.id)).length}</b>{" "}
              <span className="text-fg-600">/ {FRAME_TOTAL}</span>
            </span>
          </div>
        </div>

        {/* Equipped spotlights */}
        <div className="glass-card flex flex-col gap-4 rounded-xl p-5">
          <div className="flex items-center gap-4">
            {equippedCursorItem ? (
              <>
                <div
                  className="flex size-20 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background: `radial-gradient(120% 120% at 50% 30%, ${equippedCursorItem.palette.from}, ${equippedCursorItem.palette.to})`,
                  }}
                >
                  {equippedCursorItem.type === "cursor" ? (
                    <CursorFx cursor={equippedCursorItem} size={52} />
                  ) : (
                    <ItemArt item={equippedCursorItem} size={52} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-300">
                    Equipped cursor
                  </span>
                  <div className="truncate text-[15px] font-bold tracking-tight text-fg-100">
                    {equippedCursorItem.name}
                  </div>
                  <RarityChip rarity={equippedCursorItem.rarity} withLabel className="mt-1" />
                  <button
                    onClick={unequipCursor}
                    className="mt-1 text-[10px] font-medium text-fg-500 underline-offset-2 hover:text-fg-300 hover:underline"
                  >
                    Unequip
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-500">
                  Equipped cursor
                </span>
                <span className="text-[12px] text-fg-400">
                  None — open a case and claim your first cursor.
                </span>
              </div>
            )}
          </div>
          <div className="h-px w-full bg-border-subtle" />
          <div className="flex items-center gap-4">
            {equippedFrameItem ? (
              <>
                <div
                  className="flex size-20 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background: `radial-gradient(120% 120% at 50% 30%, ${equippedFrameItem.palette.from}, ${equippedFrameItem.palette.to})`,
                  }}
                >
                  <ItemArt item={equippedFrameItem} size={52} className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-300">
                    Equipped frame
                  </span>
                  <div className="truncate text-[15px] font-bold tracking-tight text-fg-100">
                    {equippedFrameItem.name}
                  </div>
                  <RarityChip rarity={equippedFrameItem.rarity} withLabel className="mt-1" />
                  <button
                    onClick={unequipFrame}
                    className="mt-1 text-[10px] font-medium text-fg-500 underline-offset-2 hover:text-fg-300 hover:underline"
                  >
                    Unequip
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-500">
                  Equipped frame
                </span>
                <span className="text-[12px] text-fg-400">
                  None — frames decorate your profile avatar.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface/40 p-1">
          {(["all", "owned", "missing"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                filter === f ? "bg-surface-hover text-fg-100 shadow-sm" : "text-fg-400 hover:text-fg-200",
              )}
            >
              {f === "all" ? "All" : f === "owned" ? "Owned" : "Missing"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface/40 p-1">
          {(["all", "cursor", "frame"] as TypeFilter[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={cn(
                "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                type === t ? "bg-surface-hover text-fg-100 shadow-sm" : "text-fg-400 hover:text-fg-200",
              )}
            >
              {t === "all" ? "Both" : t === "cursor" ? "Cursors" : "Frames"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setRarity("all")}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              rarity === "all"
                ? "border-accent-500/50 bg-accent-500/15 text-accent-300"
                : "border-border-subtle bg-surface/40 text-fg-400 hover:text-fg-200",
            )}
          >
            All rarities
          </button>
          {GAME_RARITY_ORDER.map((r) => {
            const meta = gameRarityMeta(r);
            return (
              <button
                key={r}
                onClick={() => setRarity(r)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  rarity === r ? meta.border + " " + meta.bg + " " + meta.text : "border-border-subtle bg-surface/40 text-fg-400 hover:text-fg-200",
                )}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        <div className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items…"
            className="h-8 w-48 rounded-lg border border-border-subtle bg-surface/50 pl-8 pr-3 text-[12px] text-fg-100 placeholder:text-fg-600 focus:border-accent-500/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {visible.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            owned={ownedMap.get(item.id)}
            equipped={item.type === "cursor" ? equippedCursor === item.id : equippedFrame === item.id}
            onEquip={item.type === "cursor" ? equipCursor : equipFrame}
          />
        ))}
      </div>

      {visible.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong/50 py-16 text-center">
          <Library className="size-8 text-fg-600" />
          <span className="text-[13px] font-medium text-fg-300">No items found</span>
          <span className="text-[12px] text-fg-500">Try a different filter, or head to the Case Store.</span>
        </div>
      )}
    </div>
  );
}