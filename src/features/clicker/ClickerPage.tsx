import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Coins,
  Cpu,
  MousePointerClick,
  Rocket,
  Zap,
  CircleDollarSign,
  ArrowUp,
  Sparkles,
} from "lucide-react";
import { useGameStore } from "@/store/game";
import { UPGRADES } from "@/game/shop";
import {
  upgradeCost,
  coinsPerClick,
  autoClicksPerSecond,
  autoCoinsPerSecond,
  comboMultiplier,
} from "@/game/shop";
import { getCursor } from "@/game/catalog";
import { GameCursorArt } from "@/game/art";
import { RarityChip } from "@/components/game/RarityChip";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";
import { cn } from "@/lib/utils";
import type { UpgradeId } from "@/game/types";

const UPGRADE_ICONS: Record<UpgradeId, typeof Cpu> = {
  cursorPower: Zap,
  autoClicker: Rocket,
  luck: Cpu,
};

interface FloatText {
  id: number;
  x: number;
  y: number;
  value: number;
}
interface CoinParticle {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  size: number;
}
interface PulseRing {
  id: number;
  x: number;
  y: number;
}

let fxId = 0;

function fmtNum(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(2)}k`;
  if (v % 1 === 0) return v.toLocaleString("en-US");
  return v.toFixed(1);
}

function UpgradeRow({ id }: { id: UpgradeId }) {
  const def = UPGRADES[id];
  const Icon = UPGRADE_ICONS[id];
  const level = useGameStore((s) => s.upgrades[id]);
  const coins = useGameStore((s) => s.coins);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const maxed = level >= def.maxLevel;
  const cost = upgradeCost(def, level);
  const affordable = coins >= cost;

  return (
    <div className="glass-card flex flex-col gap-2.5 rounded-xl p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-500/15">
          <Icon className="size-5 text-accent-300" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold tracking-tight text-fg-100">{def.name}</span>
            <span className="rounded-full border border-accent-500/40 bg-accent-500/15 px-2 py-0.5 text-[10px] font-bold text-accent-300">
              Lv {level}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-fg-500">{def.description}</p>
          <p className="mt-1.5 font-mono text-[11px] font-semibold text-success">
            {def.effect(level)} → {def.effect(Math.min(level + 1, def.maxLevel))}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent-500 to-violet-glow"
            initial={false}
            animate={{ width: `${(level / def.maxLevel) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        <button
          onClick={() => buyUpgrade(id)}
          disabled={maxed || !affordable}
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all active:scale-[0.97]",
            maxed
              ? "cursor-default border border-border-subtle bg-surface text-fg-500"
              : affordable
                ? "bg-accent-600 text-white shadow-sm shadow-accent-600/30 hover:bg-accent-500"
                : "border border-border-subtle bg-surface text-fg-500",
          )}
        >
          {maxed ? "MAX" : (
            <>
              <ArrowUp className="size-3" />
              {cost.toLocaleString("en-US")} 🪙
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function ClickerPage() {
  const coins = useGameStore((s) => s.coins);
  const totalCoinsEarned = useGameStore((s) => s.totalCoinsEarned);
  const totalClicks = useGameStore((s) => s.totalClicks);
  const combo = useGameStore((s) => s.stats.combo);
  const bestCombo = useGameStore((s) => s.stats.bestCombo);
  const cursorPower = useGameStore((s) => s.upgrades.cursorPower);
  const autoClicker = useGameStore((s) => s.upgrades.autoClicker);
  const luck = useGameStore((s) => s.upgrades.luck);
  const equipped = useGameStore((s) => s.equipped);
  const click = useGameStore((s) => s.click);

  const [floats, setFloats] = useState<FloatText[]>([]);
  const [coinsFx, setCoinsFx] = useState<CoinParticle[]>([]);
  const [rings, setRings] = useState<PulseRing[]>([]);
  const [bounceKey, setBounceKey] = useState(0);
  const [comboBurst, setComboBurst] = useState(0);
  const [milestone, setMilestone] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const lastMilestone = useRef(0);

  const equippedCursor = equipped ? getCursor(equipped) : null;

  const mult = comboMultiplier(combo);
  const perClick = coinsPerClick(cursorPower);
  const gain = perClick * mult;
  const nextStep = (Math.floor(combo / 50) + 1) * 50;
  const comboProgress = (combo % 50) / 50;
  const cps = autoClicksPerSecond(autoClicker);
  const autoRate = autoCoinsPerSecond(autoClicker, cursorPower);

  useEffect(() => {
    const m = Math.floor(combo / 50);
    if (m > lastMilestone.current) setComboBurst((c) => c + 1);
    lastMilestone.current = m;
  }, [combo]);

  useEffect(() => {
    if (comboBurst === 0) return;
    setMilestone(true);
    const t = window.setTimeout(() => setMilestone(false), 1300);
    return () => window.clearTimeout(t);
  }, [comboBurst]);

  const spawnFx = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const btn = buttonRef.current;
      const rect = btn?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const id = ++fxId;

      setFloats((prev) => [
        ...prev.slice(-9),
        { id, x, y, value: gain },
      ]);

      const burst: CoinParticle[] = Array.from({ length: 6 }, () => {
        const a = Math.random() * Math.PI * 2;
        const dist = 42 + Math.random() * 64;
        return {
          id: ++fxId,
          x,
          y,
          tx: x + Math.cos(a) * dist,
          ty: y + Math.sin(a) * dist + 18,
          size: 5 + Math.random() * 5,
        };
      });
      setCoinsFx((prev) => [...prev.slice(-20), ...burst]);

      setRings((prev) => [...prev.slice(-4), { id: ++fxId, x, y }]);
      setBounceKey((k) => k + 1);

      click();

      window.setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 850);
      window.setTimeout(
        () => setCoinsFx((prev) => prev.filter((f) => !burst.some((b) => b.id === f.id))),
        700,
      );
      window.setTimeout(() => setRings((prev) => prev.filter((r) => r.id !== id)), 550);
    },
    [click, gain],
  );

  const autoPanel = useMemo(
    () => [
      { label: "Level", value: `${autoClicker}`, sub: "auto clicker" },
      { label: "Current CPS", value: `${cps}`, sub: "auto clicks / sec" },
      { label: "Coins / sec", value: fmtNum(autoRate), sub: "passive income" },
    ],
    [autoClicker, cps, autoRate],
  );

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl glass-card">
              <MousePointerClick className="size-5 text-amber-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Coin Clicker</h1>
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Mini-game
            </span>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Farm coins with your mouse, stack combos for multipliers, and reinvest
            into upgrades that farm for you while you open cases.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2.5">
          <Coins className="size-5 text-amber-300" />
          <AnimatedNumber value={coins} className="text-xl font-bold text-amber-100" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/70">
            Coins
          </span>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Clicker stage */}
        <div className="flex flex-col gap-4">
          <div className="glass-card relative flex flex-1 flex-col items-center justify-center gap-5 overflow-hidden rounded-2xl p-8">
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <div
                className="size-72 rounded-full border border-accent-500/10"
                style={{ boxShadow: "0 0 120px 0 rgba(99,102,241,0.08)" }}
              />
            </div>

            <motion.button
              ref={buttonRef}
              onPointerDown={spawnFx}
              whileTap={{ scale: 0.88 }}
              transition={{ type: "spring", stiffness: 500, damping: 16 }}
              className="group relative flex size-56 flex-col items-center justify-center gap-2 rounded-full border-2 border-amber-400/40 bg-gradient-to-b from-amber-500/25 to-amber-600/5 shadow-2xl shadow-amber-500/20 transition-shadow hover:shadow-amber-400/30"
              aria-label="CLICK TO EARN"
            >
              <div className="absolute inset-2 rounded-full border border-amber-300/20" />

              {/* ripple rings */}
              <AnimatePresence>
                {rings.map((r) => (
                  <motion.span
                    key={r.id}
                    initial={{ opacity: 0.6, scale: 0.25 }}
                    animate={{ opacity: 0, scale: 2.4 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                    className="pointer-events-none absolute size-8 rounded-full border-2 border-amber-300/60"
                    style={{ left: r.x - 16, top: r.y - 16 }}
                  />
                ))}
              </AnimatePresence>

              {/* coin particles */}
              <AnimatePresence>
                {coinsFx.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ x: p.x, y: p.y, opacity: 1, scale: 0.6 }}
                    animate={{ x: p.tx, y: p.ty, opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.62, ease: "easeOut" }}
                    className="pointer-events-none absolute rounded-full border border-amber-200/80"
                    style={{
                      width: p.size,
                      height: p.size,
                      marginLeft: -p.size / 2,
                      marginTop: -p.size / 2,
                      background:
                        "radial-gradient(circle at 35% 30%, #fef3c7, #f59e0b 70%)",
                      boxShadow: "0 0 8px rgba(251,191,36,0.8)",
                    }}
                  />
                ))}
              </AnimatePresence>

              {/* floating +coins */}
              <AnimatePresence>
                {floats.map((f) => (
                  <motion.span
                    key={f.id}
                    initial={{ x: f.x - 20, y: f.y, opacity: 0, scale: 0.6 }}
                    animate={{ x: f.x - 20, y: f.y - 88, opacity: [0, 1, 1, 0], scale: [0.6, 1.15, 1.05, 0.95] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.85, ease: "easeOut" }}
                    className="pointer-events-none absolute z-20 text-base font-black text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]"
                  >
                    +{fmtNum(f.value)}
                  </motion.span>
                ))}
              </AnimatePresence>

              <motion.span
                key={bounceKey}
                initial={{ y: 0, scale: 1 }}
                animate={{ y: [0, -18, 0], scale: [1, 1.16, 1] }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                className="relative flex flex-col items-center"
              >
                {equippedCursor && (
                  <GameCursorArt
                    cursor={equippedCursor}
                    size={42}
                    className="mb-2 -rotate-12 drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]"
                  />
                )}
                <span className="text-6xl drop-shadow-[0_6px_16px_rgba(251,191,36,0.4)]">
                  🪙
                </span>
              </motion.span>
              <span className="text-[13px] font-bold uppercase tracking-[0.3em] text-amber-200">
                Click to earn
              </span>
              <span className="text-[11px] font-semibold text-amber-300/70">
                +{fmtNum(gain)} 🪙 / click
              </span>
            </motion.button>

            {/* combo meter */}
            <div className="relative w-full max-w-sm">
              {/* combo milestone banner */}
              <AnimatePresence>
                {milestone && combo >= 50 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.25, y: -14 }}
                    transition={{ type: "spring", stiffness: 320, damping: 15 }}
                    className="pointer-events-none absolute -top-12 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-orange-400/40 bg-orange-500/15 px-4 py-1.5 text-[13px] font-black tracking-wide text-orange-200 shadow-lg shadow-orange-500/20 backdrop-blur-sm"
                  >
                    🔥 COMBO ×{mult}
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-fg-500">
                  <CircleDollarSign className="size-3.5 text-orange-400" /> Combo
                </span>
                <span className="flex items-center gap-2">
                  <AnimatePresence>
                    {combo >= 50 && (
                      <motion.span
                        key={comboBurst}
                        initial={{ scale: 1.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 15 }}
                        className="text-[11px] font-bold text-orange-300"
                      >
                        🔥 ×{mult}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <span className="font-mono text-[12px] font-bold text-fg-100 tabular-nums">
                    {combo} / {nextStep}
                  </span>
                </span>
              </div>
              <div className="relative h-2 overflow-hidden rounded-full bg-surface-hover">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                  initial={false}
                  animate={{ width: `${Math.max(comboProgress * 100, 2)}%` }}
                  transition={{ duration: 0.15 }}
                />
                <div
                  className="absolute inset-y-0 h-full w-px bg-white/50 transition-all duration-150"
                  style={{ left: `${comboProgress * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-fg-600">
                Keep clicking — the multiplier grows every 50 clicks and decays after 3s idle.
              </p>
            </div>
          </div>

          {/* Auto Clicker panel */}
          <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="relative flex size-11 shrink-0 items-center justify-center rounded-lg bg-sky-500/15">
                <Rocket className="size-5 text-sky-300" />
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-sky-500/90 text-[8px] font-black text-white">
                  {autoClicker}
                </span>
              </div>
              <div>
                <span className="flex items-center gap-2 text-[13px] font-semibold tracking-tight text-fg-100">
                  Auto Clicker
                  <span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-sky-300">
                    Lv {autoClicker}
                  </span>
                </span>
                <span className="text-[11px] text-fg-500">
                  A drone farms passively while you browse — even in the background.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-5">
              {autoPanel.map((s) => (
                <div key={s.label} className="flex flex-col items-end">
                  <span className="font-mono text-lg font-bold text-sky-100 tabular-nums">
                    {s.value}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-fg-500">
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Clicks", value: totalClicks, fmt: (v: number) => v.toLocaleString("en-US"), icon: MousePointerClick },
              { label: "Earned", value: totalCoinsEarned, fmt: (v: number) => v.toLocaleString("en-US"), icon: Coins },
              { label: "Multiplier", value: mult, fmt: (v: number) => `×${v}`, icon: CircleDollarSign },
              { label: "Auto rate", value: autoRate, fmt: (v: number) => `${fmtNum(v)} /sec`, icon: Rocket },
            ].map((stat) => (
              <div key={stat.label} className="glass-card flex flex-col gap-1 rounded-xl p-3">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-500">
                  <stat.icon className="size-3 text-fg-500" /> {stat.label}
                </span>
                <AnimatedNumber
                  value={stat.value}
                  format={stat.fmt}
                  className="text-[15px] font-bold text-fg-100"
                />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-fg-600">
            Best combo: <span className="font-mono font-bold text-orange-300">{bestCombo}</span>
          </p>
        </div>

        {/* Shop */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
              <span className="flex items-center gap-2">
                <Sparkles className="size-4 text-accent-300" /> Upgrade Shop
              </span>
            </h2>
            <p className="text-[12px] text-fg-500">
              Spend coins on permanent upgrades. Luck also improves your case drop odds.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {(["cursorPower", "autoClicker", "luck"] as UpgradeId[]).map((id) => (
              <UpgradeRow key={id} id={id} />
            ))}
          </div>

          <div className="glass-card rounded-xl p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[12px] font-semibold text-fg-100">Luck effect on cases</span>
              <RarityChip rarity="legendary" className="ml-auto" />
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] text-fg-500">
              <span>Epic odds:</span>
              <span className="font-semibold text-violet-300">+{Math.round(1.2 * luck)}%</span>
              <span>·</span>
              <span>Legendary odds:</span>
              <span className="font-semibold text-amber-300">+{Math.round(2.4 * luck)}%</span>
              <span>·</span>
              <span>Limited odds:</span>
              <span className="font-semibold text-fuchsia-300">+{Math.round(2.4 * luck)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
