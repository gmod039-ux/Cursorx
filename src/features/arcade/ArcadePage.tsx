import { useMemo } from "react";
import {
  Gamepad2,
  PackageOpen,
  Crown,
  Sparkles,
  Library,
  MousePointer2,
  Coins,
  MousePointerClick,
  Boxes,
  Flame,
  Clock,
  Gift,
  ArrowRight,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { CASES } from "@/game/cases";
import { CURSOR_TOTAL, gameRarityMeta, getCursor } from "@/game/catalog";
import { ACHIEVEMENTS } from "@/game/achievements";
import { useGameStore, canClaimDaily, dailyRewardForStreak } from "@/store/game";
import { useNavigationStore } from "@/store/navigation";
import { useToastStore } from "@/store/toast";
import { GameCursorArt } from "@/game/art";
import { CaseArt } from "@/components/game/CaseArt";
import { RarityChip } from "@/components/game/RarityChip";
import { cn } from "@/lib/utils";
import type { GameSnapshot } from "@/game/types";

const ACHIEVE_ICONS: Record<string, typeof PackageOpen> = {
  PackageOpen,
  Crown,
  Sparkles,
  Library,
  MousePointer2,
  Coins,
  MousePointerClick,
  Boxes,
  Flame,
  Clock,
};

export function ArcadePage() {
  const minutes = useGameStore((s) => s.minutes);
  const coins = useGameStore((s) => s.coins);
  const owned = useGameStore((s) => s.owned);
  const equipped = useGameStore((s) => s.equipped);
  const casesOpened = useGameStore((s) => s.casesOpened);
  const totalClicks = useGameStore((s) => s.totalClicks);
  const bestCombo = useGameStore((s) => s.stats.bestCombo);
  const totalCoinsEarned = useGameStore((s) => s.totalCoinsEarned);
  const achievements = useGameStore((s) => s.achievements);
  const daily = useGameStore((s) => s.daily);
  const upgrades = useGameStore((s) => s.upgrades);
  const claimDaily = useGameStore((s) => s.claimDaily);
  const setView = useNavigationStore((s) => s.setView);
  const toast = useToastStore((s) => s.toast);

  const ownedMap = useMemo(() => new Map(owned.map((o) => [o.id, o])), [owned]);
  const legendaryOwned = owned.filter((o) => getCursor(o.id).rarity === "legendary").length;
  const limitedOwned = owned.filter((o) => getCursor(o.id).rarity === "limited").length;

  const snapshot: GameSnapshot = {
    minutes,
    coins,
    totalCoinsEarned,
    totalClicks,
    casesOpened,
    ownedCount: ownedMap.size,
    legendaryOwned,
    limitedOwned,
    bestCombo,
    coinsSpent: 0,
    minutesSpent: 0,
    upgradeLevel: (id) => upgrades[id],
  };

  const canClaim = canClaimDaily(daily);
  const nextDay = canClaim ? daily.streak + 1 : daily.streak;
  const displayDay = ((Math.max(nextDay, 1) - 1) % 30) + 1;
  const nextReward = dailyRewardForStreak(Math.max(nextDay, 1));
  const weekPreview = useMemo(
    () => Array.from({ length: 7 }, (_, i) => dailyRewardForStreak(Math.max(nextDay, 1) + i)),
    [nextDay],
  );

  const equippedCursor = equipped ? getCursor(equipped) : null;

  const handleClaim = () => {
    const res = claimDaily();
    if (!res.ok) {
      toast("error", "Already claimed today", "Come back tomorrow for the next reward.");
      return;
    }
    if (res.reward) {
      const r = res.reward;
      const label =
        r.kind === "coins"
          ? `${r.amount?.toLocaleString("en-US")} coins`
          : r.kind === "case"
            ? "a free case"
            : `Limited cursor${res.cursor ? `: ${res.cursor.name}` : ""}`;
      toast("success", `Daily reward claimed — Day ${res.streak}`, `You received ${label}!`);
    }
  };

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-accent-500/25 bg-gradient-to-br from-accent-600/15 via-bg-900/40 to-transparent p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 60% at 85% 10%, color-mix(in srgb, var(--color-violet-glow) 18%, transparent) 0%, transparent 60%)",
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Gamepad2 className="size-6 text-accent-300" />
              <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-accent-300">
                CursorX Arcade
              </span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-fg-100">
              Open cases. Collect cursors.
              <br />
              <span className="text-gradient">Become a legend.</span>
            </h1>
            <p className="max-w-xl text-[13px] leading-relaxed text-fg-400">
              Earn Minutes just by using CursorX, farm Coins in the clicker, crack
              crates, and complete the 200-cursor set — 20 of them Limited exclusives.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                onClick={() => setView("casestore")}
                className="flex items-center gap-2 rounded-lg bg-accent-600 px-4 py-2 text-[13px] font-semibold text-white shadow-lg shadow-accent-600/30 transition-all hover:bg-accent-500 active:scale-[0.98]"
              >
                <PackageOpen className="size-4" /> Open a case
              </button>
              <button
                onClick={() => setView("clicker")}
                className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-[13px] font-semibold text-amber-200 transition-all hover:bg-amber-400/20 active:scale-[0.98]"
              >
                <MousePointerClick className="size-4" /> Farm coins
              </button>
            </div>
          </div>

          {/* Equipped spotlight */}
          <div className="flex items-center gap-4 rounded-2xl border border-border-subtle bg-black/25 p-5 backdrop-blur-sm">
            {equippedCursor ? (
              <>
                <div
                  className="flex size-24 items-center justify-center rounded-2xl"
                  style={{
                    background: `radial-gradient(120% 120% at 50% 30%, ${equippedCursor.palette.from}, ${equippedCursor.palette.to})`,
                    boxShadow: `0 0 40px -4px ${gameRarityMeta(equippedCursor.rarity).glow[0]}`,
                  }}
                >
                  <GameCursorArt cursor={equippedCursor} size={64} className="drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg-500">
                    Equipped cursor
                  </span>
                  <span className="text-lg font-bold tracking-tight text-fg-100">
                    {equippedCursor.name}
                  </span>
                  <RarityChip rarity={equippedCursor.rarity} withLabel />
                  <button
                    onClick={() => setView("collection")}
                    className="mt-1 flex items-center gap-1 text-[11px] font-medium text-accent-300 hover:text-accent-200"
                  >
                    Browse collection <ArrowRight className="size-3" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <MousePointer2 className="size-8 text-fg-600" />
                <span className="text-[13px] font-medium text-fg-400">No cursor equipped</span>
                <button
                  onClick={() => setView("casestore")}
                  className="text-[12px] font-semibold text-accent-300 hover:text-accent-200"
                >
                  Get your first →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: Library, label: "Owned", value: `${ownedMap.size} / ${CURSOR_TOTAL}`, tone: "text-accent-300" },
          { icon: PackageOpen, label: "Cases opened", value: casesOpened, tone: "text-info" },
          { icon: Flame, label: "Best combo", value: bestCombo, tone: "text-warning" },
          { icon: Clock, label: "Active minutes", value: minutes, tone: "text-sky-300" },
        ].map((s) => (
          <div key={s.label} className="glass-card flex flex-col gap-1.5 rounded-xl p-4">
            <span className={cn("flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest", s.tone)}>
              <s.icon className="size-3.5" /> {s.label}
            </span>
            <span className="font-mono text-lg font-bold text-fg-100">
              {typeof s.value === "number" ? s.value.toLocaleString("en-US") : s.value}
            </span>
          </div>
        ))}
      </div>

      {/* Daily rewards */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Gift className="size-4 text-emerald-300" />
              <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Daily Rewards</h2>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Streak: {daily.streak} day{daily.streak === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-[12px] text-fg-500">
              Next: Day {displayDay} — {nextReward.kind === "coins" ? `${nextReward.amount?.toLocaleString("en-US")} coins` : nextReward.kind === "case" ? "a free case" : "a Limited cursor"}.
            </p>
          </div>
          <button
            onClick={handleClaim}
            disabled={!canClaim}
            className={cn(
              "flex items-center gap-2 rounded-lg px-5 py-2.5 text-[13px] font-bold transition-all active:scale-[0.98]",
              canClaim
                ? "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30 hover:from-emerald-400 hover:to-emerald-500"
                : "cursor-not-allowed border border-border-subtle bg-surface text-fg-500",
            )}
          >
            {canClaim ? (
              <>Claim Day {displayDay} reward</>
            ) : (
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4" /> Claimed today
              </span>
            )}
          </button>
        </div>

        {/* Week preview */}
        <div className="mt-4 grid grid-cols-7 gap-2">
          {weekPreview.map((r, i) => {
            const dayNum = displayDay + i;
            const isNext = i === 0 && canClaim;
            const special = r.kind !== "coins";
            return (
              <div
                key={i}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center",
                  isNext
                    ? "border-emerald-400/50 bg-emerald-400/10"
                    : special
                      ? "border-fuchsia-400/25 bg-fuchsia-500/5"
                      : "border-border-subtle bg-surface/40",
                )}
              >
                <span className={cn("text-[9px] font-bold uppercase tracking-wider", isNext ? "text-emerald-300" : special ? "text-fuchsia-300" : "text-fg-500")}>
                  Day {dayNum}
                </span>
                <span className={cn("text-base leading-none", r.kind === "coins" ? "" : "")}>
                  {r.kind === "coins" ? "🪙" : r.kind === "case" ? "📦" : "✨"}
                </span>
                <span className="text-[8px] font-semibold text-fg-500">
                  {r.kind === "coins" ? r.amount?.toLocaleString("en-US") : r.kind === "case" ? "Case" : "Limited"}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-fg-600">
          Streaks reset only if you miss a day. Day 7 gives a free Rare Case, Day 30 a Limited cursor.
        </p>
      </div>

      {/* Featured cases */}
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Case Store</h2>
            <p className="text-[12px] text-fg-500">Three crates await — pick your gamble.</p>
          </div>
          <button
            onClick={() => setView("casestore")}
            className="flex items-center gap-1.5 text-[12px] font-medium text-accent-300 hover:text-accent-200"
          >
            Visit store <ArrowRight className="size-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CASES.map((def) => (
            <button
              key={def.id}
              onClick={() => setView("casestore")}
              className="group flex items-center gap-4 rounded-xl border border-border-subtle bg-surface/30 p-4 text-left transition-all duration-200 hover:border-border-strong hover:bg-surface/50"
            >
              <div
                className="flex size-20 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background: `radial-gradient(120% 120% at 50% 0%, ${def.palette.from}, ${def.palette.to})`,
                }}
              >
                <CaseArt def={def} size={64} className="transition-transform duration-300 group-hover:scale-110" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[14px] font-bold tracking-tight text-fg-100">{def.name}</span>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-fg-500">{def.tagline}</p>
                <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-sky-300">
                  ⏱️ {def.priceMinutes.toLocaleString("en-US")}
                  <span className="mx-0.5 text-fg-600">/</span>
                  🪙 {def.priceCoins.toLocaleString("en-US")}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Achievements */}
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Achievements</h2>
            <p className="text-[12px] text-fg-500">
              {Object.keys(achievements).length} of {ACHIEVEMENTS.length} unlocked
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {ACHIEVEMENTS.map((a) => {
            const unlockedAt = achievements[a.id];
            const Icon = ACHIEVE_ICONS[a.icon] ?? Sparkles;
            const progress = a.progress(snapshot);
            return (
              <div
                key={a.id}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border p-3.5 transition-colors",
                  unlockedAt
                    ? "border-amber-400/30 bg-amber-400/5"
                    : "border-border-subtle bg-surface/30 opacity-75",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      unlockedAt ? "bg-amber-400/15" : "bg-surface-hover",
                    )}
                  >
                    {unlockedAt ? (
                      <Icon className="size-4 text-amber-300" />
                    ) : (
                      <Lock className="size-3.5 text-fg-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className={cn("block truncate text-[13px] font-semibold tracking-tight", unlockedAt ? "text-amber-100" : "text-fg-200")}>
                      {a.name}
                    </span>
                    <span className="block truncate text-[10px] text-fg-500">
                      {unlockedAt ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}` : "Locked"}
                    </span>
                  </div>
                </div>
                <p className="line-clamp-2 text-[11px] leading-snug text-fg-500">{a.description}</p>
                <span className={cn("mt-auto truncate font-mono text-[10px]", unlockedAt ? "text-emerald-300" : "text-fg-600")}>
                  {unlockedAt ? "✓ COMPLETE" : progress}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-fg-600">
        Lucky drops to you, commander. Every Limited cursor completes a story — how many can you catch?
      </p>
    </div>
  );
}
