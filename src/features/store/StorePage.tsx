import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PackageOpen, Clock3, Coins, Gift, MousePointer2, Frame as FrameIcon } from "lucide-react";
import { CURSOR_CASES, FRAME_CASES, oddsSummary, rewardPreview, caseKindLabel } from "@/game/cases";
import { gameRarityMeta } from "@/game/catalog";
import { useGameStore } from "@/store/game";
import { useToastStore } from "@/store/toast";
import { CaseArt } from "@/components/game/CaseArt";
import { RarityChip } from "@/components/game/RarityChip";
import { CursorFx } from "@/components/game/CursorFx";
import { ItemArt } from "@/game/art";
import { CaseOpenDialog } from "@/components/game/CaseOpenDialog";
import { cn } from "@/lib/utils";
import type { CaseDef, GameItem, PayMethod } from "@/game/types";

function fmtPct(pct: number): string {
  if (pct === 0) return "0%";
  if (pct >= 1) return `${Number(pct.toFixed(1))}%`;
  return `${Number(pct.toFixed(4))}%`;
}

/** A single representative item shown in the "possible rewards" row. */
function RewardThumb({ item }: { item: GameItem }) {
  if (item.type === "cursor") {
    return <CursorFx cursor={item} size={34} />;
  }
  return <ItemArt item={item} size={34} />;
}

function CaseCard({
  def,
  method,
  ownedFree,
  onOpen,
}: {
  def: CaseDef;
  method: PayMethod;
  ownedFree: number;
  onOpen: () => void;
}) {
  const minutes = useGameStore((s) => s.minutes);
  const coins = useGameStore((s) => s.coins);
  const odds = oddsSummary(def);
  const preview = rewardPreview(def);
  const isCursor = def.kind === "cursor";

  const cost = method === "minutes" ? def.priceMinutes : def.priceCoins;
  const balance = method === "minutes" ? minutes : coins;
  const affordable = balance >= cost || ownedFree > 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface/30 transition-all duration-200 hover:border-border-strong hover:shadow-2xl hover:shadow-black/30"
    >
      {/* glow header */}
      <div
        className="relative flex h-44 items-center justify-center overflow-hidden p-6"
        style={{
          background: `radial-gradient(120% 120% at 50% 0%, ${def.palette.from} 0%, ${def.palette.to} 100%)`,
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background: `radial-gradient(60% 60% at 50% 100%, color-mix(in srgb, ${def.palette.glow} 50%, transparent) 0%, transparent 70%)`,
          }}
        />
        <CaseArt def={def} size={150} floating className="relative z-10 drop-shadow-[0_18px_28px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-105" />

        {/* case family badge */}
        <span
          className={cn(
            "absolute left-3 top-3 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm",
            isCursor
              ? "bg-sky-500/85 text-white"
              : "bg-fuchsia-600/85 text-white",
          )}
        >
          {isCursor ? <MousePointer2 className="size-3" /> : <FrameIcon className="size-3" />}
          {caseKindLabel(def.kind)}
        </span>

        {ownedFree > 0 && (
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
            <Gift className="size-3" /> ×{ownedFree} owned
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[17px] font-bold tracking-tight text-fg-100">{def.name}</span>
            <span className="text-[12px] text-fg-400">{def.tagline}</span>
          </div>
        </div>
        <p className="text-[12px] leading-relaxed text-fg-500">{def.description}</p>

        {/* Possible rewards preview */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-500">
            Possible rewards
          </span>
          <div className="flex items-center gap-1.5">
            {preview.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface/40 px-1.5 py-1"
                title={it.name}
              >
                <RewardThumb item={it} />
                <span className="size-1.5 rounded-full" style={{ background: gameRarityMeta(it.rarity).glow[0] }} />
              </div>
            ))}
            <span className="ml-1 text-[10px] text-fg-600">one per rarity</span>
          </div>
        </div>

        {/* Odds */}
        <div className="mt-auto flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-fg-500">
            Drop rates
          </span>
          <div className="flex flex-wrap gap-1.5">
            {odds.map((o) => {
              const m = gameRarityMeta(o.rarity);
              return (
                <span
                  key={o.rarity}
                  className={cn(
                    "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                    m.border,
                    m.bg,
                    m.text,
                  )}
                >
                  <span className="size-1 rounded-full" style={{ background: m.glow[0] }} />
                  {m.short} {fmtPct(o.pct)}
                </span>
              );
            })}
          </div>

          <div className="mt-1 flex items-center justify-between border-t border-border-subtle pt-3">
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-500">
                Price
              </span>
              <span className="flex items-center gap-1.5 text-[13px] font-bold text-fg-100">
                {method === "minutes" ? (
                  <>
                    <Clock3 className="size-3.5 text-sky-300" /> {def.priceMinutes.toLocaleString("en-US")} <span className="text-[10px] font-medium text-fg-500">MINUTES</span>
                  </>
                ) : (
                  <>
                    <Coins className="size-3.5 text-amber-300" /> {def.priceCoins.toLocaleString("en-US")} <span className="text-[10px] font-medium text-fg-500">COINS</span>
                  </>
                )}
              </span>
            </div>
            <button
              onClick={onOpen}
              disabled={!affordable}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold transition-all active:scale-[0.97]",
                affordable
                  ? "bg-accent-600 text-white shadow-lg shadow-accent-600/30 hover:bg-accent-500"
                  : "cursor-not-allowed border border-border-subtle bg-surface text-fg-500",
              )}
              title={affordable ? `Open ${def.name}` : "Not enough funds"}
            >
              <PackageOpen className="size-4" /> Open
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function StorePage() {
  const [method, setMethod] = useState<PayMethod>("minutes");
  const [opening, setOpening] = useState<{
    caseId: string;
    winner: GameItem;
    usedFreeCase: boolean;
  } | null>(null);
  const inventory = useGameStore((s) => s.inventory);
  const toast = useToastStore((s) => s.toast);

  const handleOpen = (def: CaseDef) => {
    if (opening) return;
    const res = useGameStore.getState().startOpen(def.id, method);
    if (!res.ok) {
      toast("error", "Can't open case", res.message);
      return;
    }
    setOpening({ caseId: def.id, winner: res.winner, usedFreeCase: res.usedFreeCase });
  };

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl glass-card">
              <PackageOpen className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Case Store</h1>
            <RarityChip rarity="limited" />
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Six crates, two fortunes. Cursor Cases drop only cursors, Frame Cases
            drop only profile frames — the odds are printed right on the box. Limited
            drops only come from the Legendary cases.
          </p>
        </div>

        {/* Payment toggle */}
        <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface/40 p-1">
          {(["minutes", "coins"] as PayMethod[]).map((m) => (
            <button
              key={m}
              onClick={() => setMethod(m)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition-all",
                method === m
                  ? "bg-accent-600 text-white shadow-sm"
                  : "text-fg-400 hover:text-fg-200",
              )}
            >
              {m === "minutes" ? (
                <Clock3 className="size-3.5" />
              ) : (
                <Coins className="size-3.5" />
              )}
              Pay with {m === "minutes" ? "Minutes" : "Coins"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-8">
        {/* Cursor Cases */}
        <section aria-label="Cursor Cases" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10">
              <MousePointer2 className="size-4 text-sky-300" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                Cursor Cases
              </h2>
              <p className="text-[12px] text-fg-500">
                Cursor rewards only — profile frames never drop here.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {CURSOR_CASES.map((def) => (
              <CaseCard
                key={def.id}
                def={def}
                method={method}
                ownedFree={inventory[def.id] ?? 0}
                onOpen={() => handleOpen(def)}
              />
            ))}
          </div>
        </section>

        {/* Frame Cases */}
        <section aria-label="Frame Cases" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/10">
              <FrameIcon className="size-4 text-fuchsia-300" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                Frame Cases
              </h2>
              <p className="text-[12px] text-fg-500">
                Profile frame rewards only — cursors never drop here.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {FRAME_CASES.map((def) => (
              <CaseCard
                key={def.id}
                def={def}
                method={method}
                ownedFree={inventory[def.id] ?? 0}
                onOpen={() => handleOpen(def)}
              />
            ))}
          </div>
        </section>
      </div>

      <p className="text-[11px] text-fg-600">
        Free cases from Daily Rewards are used automatically before any payment. Luck
        upgrades raise your chances on every crate.
      </p>

      <AnimatePresence>
        {opening && (
          <CaseOpenDialog
            caseId={opening.caseId}
            winner={opening.winner}
            usedFreeCase={opening.usedFreeCase}
            method={method}
            onClose={() => setOpening(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
