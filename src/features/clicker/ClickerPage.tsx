import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Coins, Cpu, MousePointerClick, Rocket, Zap, CircleDollarSign, ArrowUp } from "lucide-react";
import { useGameStore } from "@/store/game";
import { UPGRADES } from "@/game/shop";
import { upgradeCost, coinsPerClick, autoCoinsPerSecond, comboMultiplier } from "@/game/shop";
import { RarityChip } from "@/components/game/RarityChip";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";
import { cn } from "@/lib/utils";
import type { UpgradeId } from "@/game/types";

const UPGRADE_ICONS: Record<UpgradeId, typeof Cpu> = {
  cursorPower: Zap,
  autoClicker: Rocket,
  luck: Cpu,
};

interface FloatCoin {
  id: number;
  x: number;
  y: number;
  value: number;
}

let floatId = 0;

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
  const click = useGameStore((s) => s.click);

  const [floats, setFloats] = useState<FloatCoin[]>([]);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const mult = comboMultiplier(combo);
  const perClick = coinsPerClick(cursorPower);
  const gain = perClick * mult;
  const nextStep = (Math.floor(combo / 50) + 1) * 50;
  const comboProgress = (combo % 50) / 50;

  const handleClick = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const btn = buttonRef.current;
    const rect = btn?.getBoundingClientRect();
    const id = ++floatId;
    const fx = rect ? rect.width / 2 + (Math.random() - 0.5) * rect.width * 0.8 : 0;
    const fy = rect ? rect.height / 2 + (Math.random() - 0.5) * rect.height * 0.6 : 0;
    setFloats((prev) => [...prev.slice(-14), { id, x: fx, y: fy, value: gain }]);
    click();
    window.setTimeout(() => {
      setFloats((prev) => prev.filter((f) => f.id !== id));
    }, 900);
  }, [click, gain]);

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
            {/* ambient rings */}
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <div className="size-72 rounded-full border border-accent-500/10" style={{ boxShadow: "0 0 120px 0 rgba(99,102,241,0.08)" }} />
            </div>

            <motion.button
              ref={buttonRef}
              onPointerDown={handleClick}
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className="group relative flex size-56 flex-col items-center justify-center gap-2 rounded-full border-2 border-amber-400/40 bg-gradient-to-b from-amber-500/25 to-amber-600/5 shadow-2xl shadow-amber-500/20 transition-shadow hover:shadow-amber-400/30"
              aria-label="CLICK TO EARN"
            >
              <div className="absolute inset-2 rounded-full border border-amber-300/20" />
              <span className="text-6xl drop-shadow-[0_6px_16px_rgba(251,191,36,0.4)] transition-transform duration-150 group-active:scale-90">
                🪙
              </span>
              <span className="text-[13px] font-bold uppercase tracking-[0.3em] text-amber-200">
                Click to earn
              </span>
              <span className="text-[11px] font-semibold text-amber-300/70">+{gain} 🪙 / click</span>

              {/* floating coins */}
              <AnimatePresence>
                {floats.map((f) => (
                  <motion.span
                    key={f.id}
                    initial={{ opacity: 1, scale: 0.6, y: f.y }}
                    animate={{ opacity: 0, scale: 1.2, y: f.y - 90 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 text-lg font-black text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]"
                    style={{ x: f.x - 110 }}
                  >
                    +{f.value}
                  </motion.span>
                ))}
              </AnimatePresence>
            </motion.button>

            {/* combo meter */}
            <div className="w-full max-w-sm">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-fg-500">
                  <CircleDollarSign className="size-3.5 text-orange-400" /> Combo
                </span>
                <span className="flex items-center gap-2">
                  {combo >= 50 && (
                    <span className="text-[11px] font-bold text-orange-300">🔥 ×{mult}</span>
                  )}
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

          {/* Stats row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Clicks", value: totalClicks, fmt: (v: number) => v.toLocaleString("en-US"), icon: MousePointerClick },
              { label: "Earned", value: totalCoinsEarned, fmt: (v: number) => v.toLocaleString("en-US"), icon: Coins },
              { label: "Multiplier", value: mult, fmt: (v: number) => `×${v}`, icon: CircleDollarSign },
              { label: "Auto", value: Math.round(autoCoinsPerSecond(autoClicker) * 60), fmt: (v: number) => `${v} /min`, icon: Rocket },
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
                <Rocket className="size-4 text-accent-300" /> Upgrade Shop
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
