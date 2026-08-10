import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Store,
  MousePointer2,
  Frame as FrameIcon,
  Coins,
  Check,
  Sparkles,
} from "lucide-react";
import {
  CURSORS,
  PROFILE_FRAMES,
  GAME_RARITY_ORDER,
  gameRarityMeta,
} from "@/game/catalog";
import { useGameStore } from "@/store/game";
import { useToastStore } from "@/store/toast";
import { shopItemPrice } from "@/game/shop";
import { CursorFx } from "@/components/game/CursorFx";
import { ItemArt } from "@/game/art";
import { RarityChip } from "@/components/game/RarityChip";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";
import { cn } from "@/lib/utils";
import type { GameItem, ItemType, OwnedItem } from "@/game/types";

type ShopTab = ItemType;

/** Art slot: rarity animation for cursors, plain PNG for profile frames. */
function ShopArt({
  item,
  size,
  className,
}: {
  item: GameItem;
  size: number;
  className?: string;
}) {
  if (item.type === "cursor") {
    return <CursorFx cursor={item} size={size} className={className} />;
  }
  return <ItemArt item={item} size={size} className={className} />;
}

/**
 * A single cosmetic for sale. Shows preview, name, rarity, price and the
 * owned/equipped state, plus the right action for each state:
 *   not owned + affordable  → Buy (deducts coins, grants the item)
 *   not owned + too poor    → muted Buy that explains the shortfall
 *   owned                   → Equip (the item is already in your collection)
 *   owned + equipped        → Equipped (disabled, already active)
 */
function ShopItemCard({
  item,
  owned,
  equipped,
  coins,
  onBuy,
  onEquip,
  index,
}: {
  item: GameItem;
  owned?: OwnedItem;
  equipped: boolean;
  coins: number;
  onBuy: (item: GameItem) => void;
  onEquip: (id: string) => void;
  index: number;
}) {
  const price = shopItemPrice(item);
  const meta = gameRarityMeta(item.rarity);
  const isOwned = Boolean(owned);
  const affordable = coins >= price;
  const shortfall = price - coins;

  const art = (
    <ShopArt
      item={item}
      size={72}
      className="relative z-10 drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-[1.06]"
    />
  );

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.02, 0.22), ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface/30 transition-all duration-200 hover:border-border-strong hover:shadow-2xl hover:shadow-black/30"
    >
      {/* Preview stage */}
      <div
        className="relative flex h-40 items-center justify-center overflow-hidden p-5"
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
        {/* rarity glow pool behind the art */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-55"
          style={{
            background: `radial-gradient(60% 60% at 50% 100%, color-mix(in srgb, ${item.palette.glow} 45%, transparent) 0%, transparent 70%)`,
          }}
        />
        {/* owned / equipped state chips */}
        {isOwned && (
          <span className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
            {equipped ? <><Check className="size-3" /> Equipped</> : <><Check className="size-3" /> Owned</>}
          </span>
        )}
        <span className="absolute left-2.5 top-2.5 z-20 flex items-center gap-1 rounded bg-black/45 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-fg-300 backdrop-blur-sm">
          {item.type === "frame" ? <FrameIcon className="size-2.5" /> : <MousePointer2 className="size-2.5" />}
          {item.type === "frame" ? "Frame" : "Cursor"}
        </span>
        <RarityChip rarity={item.rarity} className="absolute bottom-2.5 right-2.5 z-20" />

        {item.limited && (
          <span className="absolute right-2.5 top-9 z-20 flex items-center gap-1 rounded-full border border-fuchsia-300/40 bg-black/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-fuchsia-200 backdrop-blur-sm">
            <Sparkles className="size-2.5" /> Limited
          </span>
        )}

        {art}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <span className={cn("truncate text-[14px] font-semibold tracking-tight", isOwned ? "text-fg-100" : "text-fg-100")}>
            {item.name}
          </span>
          <span className={cn("shrink-0 text-[9px] font-bold uppercase tracking-[0.16em]", meta.text)}>
            {meta.short}
          </span>
        </div>
        <span className="line-clamp-2 text-[11px] leading-snug text-fg-500">{item.tagline}</span>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-border-subtle pt-3">
          {isOwned ? (
            <>
              <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-300/80">
                In your collection
              </span>
              <button
                onClick={() => onEquip(item.id)}
                disabled={equipped}
                title={equipped ? `Equipped: ${item.name}` : `Equip ${item.name}`}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-all active:scale-[0.97]",
                  equipped
                    ? "cursor-default bg-accent-600/25 text-accent-300 ring-1 ring-inset ring-accent-500/40"
                    : "bg-accent-600 text-white shadow-sm shadow-accent-600/30 hover:bg-accent-500",
                )}
              >
                {equipped ? (<><Check className="size-3.5" /> Equipped</>) : "Equip"}
              </button>
            </>
          ) : (
            <>
              <div className="flex min-w-0 flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-500">
                  Price
                </span>
                <span
                  className={cn(
                    "flex items-center gap-1 font-mono text-[14px] font-bold",
                    affordable ? "text-amber-200" : "text-danger",
                  )}
                >
                  <Coins className="size-3.5 text-amber-300" />
                  {price.toLocaleString("en-US")}
                </span>
                {!affordable && (
                  <span className="mt-0.5 text-[10px] font-medium text-danger/90">
                    Needs {shortfall.toLocaleString("en-US")} more
                  </span>
                )}
              </div>
              <button
                onClick={() => onBuy(item)}
                title={affordable ? `Buy ${item.name}` : "Not enough coins"}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-all active:scale-[0.97]",
                  affordable
                    ? "bg-accent-600 text-white shadow-lg shadow-accent-600/30 hover:bg-accent-500"
                    : "border border-border-subtle bg-surface text-fg-500 hover:border-danger/40 hover:text-danger",
                )}
              >
                <Coins className="size-3.5" /> Buy
              </button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function ShopPage() {
  const [tab, setTab] = useState<ShopTab>("cursor");
  const coins = useGameStore((s) => s.coins);
  const owned = useGameStore((s) => s.owned);
  const equippedCursor = useGameStore((s) => s.equippedCursor);
  const equippedFrame = useGameStore((s) => s.equippedFrame);
  const equipCursor = useGameStore((s) => s.equipCursor);
  const equipFrame = useGameStore((s) => s.equipFrame);
  const toast = useToastStore((s) => s.toast);

  const ownedMap = useMemo(() => new Map(owned.map((o) => [o.id, o])), [owned]);

  const items = useMemo(() => {
    const list = tab === "cursor" ? CURSORS : PROFILE_FRAMES;
    return [...list].sort(
      (a, b) =>
        GAME_RARITY_ORDER.indexOf(a.rarity) - GAME_RARITY_ORDER.indexOf(b.rarity) ||
        a.name.localeCompare(b.name),
    );
  }, [tab]);

  const handleBuy = (item: GameItem) => {
    const res = useGameStore.getState().buyItem(item.id);
    if (res.ok) {
      toast(
        "success",
        `${item.name} purchased`,
        `${res.price.toLocaleString("en-US")} coins deducted — added to your collection.`,
      );
      return;
    }
    if (res.reason === "funds") {
      toast("error", "Not enough coins", res.message);
    } else {
      toast("info", "Already owned", res.message);
    }
  };

  const handleEquip = (id: string) => {
    if (tab === "cursor") equipCursor(id);
    else equipFrame(id);
  };

  const equippedForTab = tab === "cursor" ? equippedCursor : equippedFrame;

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl glass-card">
              <Store className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Shop</h1>
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Collectibles
            </span>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Buy cosmetics outright with your coins — no crate luck required. Every
            item is a one-time purchase and moves straight into your collection.
          </p>
        </div>

        {/* Coin balance */}
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2.5">
          <Coins className="size-5 text-amber-300" />
          <AnimatedNumber value={coins} className="text-xl font-bold text-amber-100" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/70">
            Coins
          </span>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface/40 p-1">
        {(["cursor", "frame"] as ShopTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-5 py-2 text-[12px] font-semibold transition-all",
              tab === t
                ? t === "cursor"
                  ? "bg-sky-500/90 text-white shadow-sm"
                  : "bg-fuchsia-600/90 text-white shadow-sm"
                : "text-fg-400 hover:text-fg-200",
            )}
          >
            {t === "cursor" ? <MousePointer2 className="size-3.5" /> : <FrameIcon className="size-3.5" />}
            {t === "cursor" ? "Cursors" : "Profile Frames"}
          </button>
        ))}
      </div>

      {/* Items grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {items.map((item, i) => (
          <ShopItemCard
            key={item.id}
            item={item}
            owned={ownedMap.get(item.id)}
            equipped={equippedForTab === item.id}
            coins={coins}
            onBuy={handleBuy}
            onEquip={handleEquip}
            index={i}
          />
        ))}
      </div>

      <p className="text-[11px] text-fg-600">
        Prices are rarity-fixed and shown above. Items earned from cases do not need
        repurchasing — the Shop marks anything you already own as Owned.
      </p>
    </div>
  );
}