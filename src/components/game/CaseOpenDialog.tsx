import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, SkipForward, Library, Layers } from "lucide-react";
import { getCase, rollRarity, caseKindLabel } from "@/game/cases";
import { gameRarityMeta, ITEM_TOTAL, typedItemPool } from "@/game/catalog";
import { ItemArt } from "@/game/art";
import { CursorFx } from "@/components/game/CursorFx";
import { RarityChip } from "@/components/game/RarityChip";
import { ParticleBurst } from "@/components/game/ParticleBurst";
import { Confetti } from "@/components/game/Confetti";
import { useGameStore } from "@/store/game";
import { useNavigationStore } from "@/store/navigation";
import { sfx } from "@/game/sounds";
import { cn, formatDate } from "@/lib/utils";
import type { CaseDef, GameItem, GameRarity, PayMethod } from "@/game/types";

const CARD_W = 88;
const PITCH = 98;
const WIN_INDEX = 44;
const LEAD = 24;
const TAIL = 8;
const SPIN_DISTANCE = 3600;
const SPIN_DURATION = 4000;

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

/**
 * Roulette easing — front-loaded like a CS2 case: a quick launch, a short
 * sustained cruise, then a long dramatic deceleration onto the winner.
 */
function spinEase(t: number): number {
  const u = clamp01(t);
  const launch = 0.1;
  if (u < launch) return easeOutQuad(u / launch) * 0.06;
  return 0.06 + 0.94 * easeOutQuint((u - launch) / (1 - launch));
}

/**
 * Picks a filler card for the roulette strip. A case is locked to one reward
 * family (cursor/frame), so filler cards always come from `def.kind` — a
 * Cursor Case never shows a profile frame and vice-versa.
 */
function randomFiller(def: CaseDef, winner: GameItem): GameItem {
  const rarity = rollRarity(def, 0);
  let pool = typedItemPool(def.kind, rarity);
  if (pool.length === 0) pool = typedItemPool(def.kind, "common");
  if (pool.length === 0) return winner;
  let item = pool[Math.floor(Math.random() * pool.length)];
  let guard = 0;
  while (item.id === winner.id && pool.length > 1 && guard++ < 8) {
    item = pool[Math.floor(Math.random() * pool.length)];
  }
  return item;
}

function rewardLine(rarity: GameRarity, usedFreeCase: boolean, method: PayMethod, kind: string) {
  return `${kind} · ${usedFreeCase ? "free case" : method === "minutes" ? "Minutes" : "Coins"} · ${gameRarityMeta(rarity).label}`;
}

function burstConfig(rarity: GameRarity) {
  switch (rarity) {
    case "limited":
      return { count: 160, radius: 280 };
    case "legendary":
      return { count: 130, radius: 240 };
    case "epic":
      return { count: 95, radius: 180 };
    case "rare":
      return { count: 75, radius: 150 };
    default:
      return { count: 60, radius: 130 };
  }
}

interface StripCard {
  key: string;
  index: number;
  item: GameItem;
}

/**
 * Premium case opening — a RAF-driven roulette that never shows a blank frame:
 * the strip is rendered and positioned on the very first commit, spins with a
 * smooth eased deceleration, and lands exactly on the rolled item (which is
 * guaranteed to sit at the center marker) before celebrating with rarity-graded
 * particles, glow, flash and camera shake. The winning item's own rarity/theme
 * animation plays on reveal. Cases are single-family: a Cursor Case spins only
 * cursors and a Frame Case spins only profile frames, and the displayed winner
 * is always the exact item granted by the game store.
 */
export function CaseOpenDialog({
  caseId,
  winner,
  usedFreeCase,
  method,
  onClose,
}: {
  caseId: string;
  winner: GameItem;
  usedFreeCase: boolean;
  method: PayMethod;
  onClose: () => void;
}) {
  const def = getCase(caseId);
  const finishOpen = useGameStore((s) => s.finishOpen);
  const finishOpenRef = useRef(finishOpen);
  useEffect(() => {
    finishOpenRef.current = finishOpen;
  }, [finishOpen]);
  const equipCursor = useGameStore((s) => s.equipCursor);
  const equipFrame = useGameStore((s) => s.equipFrame);
  const ownedCount = useGameStore((s) => s.owned.length);
  const setView = useNavigationStore((s) => s.setView);

  const [wasOwned] = useState(() =>
    useGameStore.getState().owned.some((o) => o.id === winner.id),
  );
  const [phase, setPhase] = useState<"spin" | "landing" | "done">("spin");
  const [skip, setSkip] = useState(false);
  const [shake, setShake] = useState(false);
  const [flash, setFlash] = useState<"legendary" | "limited" | null>(null);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<number, HTMLDivElement>());
  const rafRef = useRef<number | null>(null);
  const currentXRef = useRef(0);
  const doneTimerRef = useRef<number | null>(null);
  const landedRef = useRef(false);

  const strip = useMemo<StripCard[]>(() => {
    if (!def) return [];
    const items: StripCard[] = [];
    for (let i = -LEAD; i <= WIN_INDEX + TAIL; i++) {
      items.push({
        key: `${i}`,
        index: i,
        item: i === WIN_INDEX ? winner : randomFiller(def, winner),
      });
    }
    return items;
  }, [def, winner]);

  const handleLand = useCallback(() => {
    if (landedRef.current) return;
    landedRef.current = true;
    finishOpen();
    sfx.land();
    const rect = viewportRef.current?.getBoundingClientRect();
    setBurst({
      x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    });

    const reduced = document.documentElement.dataset.reducedMotion === "true";
    const premium = winner.rarity === "legendary" || winner.rarity === "limited";

    if (winner.rarity === "legendary") {
      sfx.legendary();
      if (!reduced) setFlash("legendary");
    } else if (winner.rarity === "limited") {
      sfx.limited();
      if (!reduced) setFlash("limited");
    } else {
      sfx.reveal(winner.rarity);
      if (winner.rarity === "epic" || winner.rarity === "rare") sfx.victory();
    }
    if (premium && !reduced) setShake(true);

    setPhase("landing");
    if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    doneTimerRef.current = window.setTimeout(
      () => setPhase("done"),
      premium ? 2400 : 1700,
    );
  }, [finishOpen, winner]);

  const landRef = useRef(handleLand);
  landRef.current = handleLand;

  const runSpin = useCallback(
    (fromX: number, duration: number, ease: (t: number) => number, onDone: () => void) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const vw = viewportRef.current?.clientWidth ?? 760;
      const finalX = vw / 2 - WIN_INDEX * PITCH - CARD_W / 2;
      const startX = fromX;
      let lastPassed = Math.floor((vw / 2 - CARD_W / 2 - startX) / PITCH);
      let prevX = startX;
      let prevT = performance.now();
      const t0 = performance.now();

      const loop = (now: number) => {
        const t = Math.min((now - t0) / duration, 1);
        const x = startX + (finalX - startX) * ease(t);
        currentXRef.current = x;
        if (stripRef.current) {
          stripRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
        }

        const dt = Math.max(now - prevT, 1);
        const speed = Math.abs(prevX - x) / dt;
        prevX = x;
        prevT = now;

        const passed = Math.floor((vw / 2 - CARD_W / 2 - x) / PITCH);
        if (passed > lastPassed) {
          const n = Math.min(passed - lastPassed, 4);
          const energy = Math.min(Math.max(speed / 3, 0.2), 1);
          for (let k = 0; k < n; k++) {
            const i = lastPassed + 1 + k;
            sfx.tick(energy);
            cardRefs.current.get(i)?.classList.add("arcade-pass");
          }
          lastPassed += n;
        }

        if (t >= 1) {
          if (stripRef.current) {
            stripRef.current.style.transform = `translate3d(${finalX}px, 0, 0)`;
          }
          onDone();
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!def) return;
    sfx.open();
    const vw = viewportRef.current?.clientWidth ?? 760;
    const finalX = vw / 2 - WIN_INDEX * PITCH - CARD_W / 2;
    const startX = finalX + SPIN_DISTANCE;
    currentXRef.current = startX;
    const reduced = document.documentElement.dataset.reducedMotion === "true";

    if (stripRef.current) {
      stripRef.current.style.transform = `translate3d(${startX}px, 0, 0)`;
    }
    if (reduced) {
      if (stripRef.current) {
        stripRef.current.style.transform = `translate3d(${finalX}px, 0, 0)`;
      }
      landRef.current();
      return;
    }
    runSpin(startX, SPIN_DURATION, spinEase, () => landRef.current());
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [def, runSpin]);

  useEffect(() => {
    if (phase === "landing") {
      cardRefs.current.get(WIN_INDEX)?.classList.add("arcade-winner");
    }
  }, [phase]);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
      // If the dialog unmounts before landing (e.g. the user navigates away
      // mid-spin), the payment or free case was already consumed in startOpen —
      // settle the reward so it isn't silently lost.
      if (!landedRef.current) finishOpenRef.current();
    },
    [],
  );

  const handleSkip = useCallback(() => {
    if (phase !== "spin" || landedRef.current) return;
    setSkip(true);
    runSpin(currentXRef.current, 320, (t) => t, () => landRef.current());
  }, [phase, runSpin]);

  const handleEquip = () => {
    if (winner.type === "cursor") equipCursor(winner.id);
    else equipFrame(winner.id);
    onClose();
  };

  const handleContinue = () => {
    onClose();
  };

  if (!def) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-bg-950/90 backdrop-blur-sm">
        <div className="glass-strong flex flex-col gap-3 rounded-2xl p-6 text-center">
          <span className="text-sm font-semibold text-danger">Unknown case.</span>
          <button
            onClick={onClose}
            className="rounded-lg bg-accent-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-500"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const meta = gameRarityMeta(winner.rarity);
  const limited = winner.rarity === "limited";
  const premium = winner.rarity === "legendary" || limited;
  const { count, radius } = burstConfig(winner.rarity);
  const glowColor = limited ? "#e879f9" : meta.glow[0];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-bg-950/85 backdrop-blur-md"
    >
      {/* ambient stage glow — guarantees a rich backdrop even mid-animation */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(70% 55% at 50% 42%, ${glowColor}1a 0%, transparent 62%), radial-gradient(120% 90% at 50% 115%, rgba(0,0,0,0.55) 0%, transparent 70%)`,
        }}
      />

      {burst && (
        <ParticleBurst
          colors={[...meta.glow, winner.palette.glow, "#ffffff"]}
          x={burst.x}
          y={burst.y}
          count={count}
          radius={radius}
        />
      )}
      {burst && limited && <Confetti />}

      {flash && (
        <motion.div
          key={flash}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.85, 0] }}
          transition={{ duration: 0.9, times: [0, 0.22, 1], ease: "easeOut" }}
          className="pointer-events-none fixed inset-0 z-[88]"
          style={{
            background:
              flash === "legendary"
                ? "radial-gradient(circle, rgba(255,244,214,0.95) 0%, rgba(251,191,36,0.45) 42%, transparent 78%)"
                : "conic-gradient(from 0deg, rgba(232,121,249,0.5), rgba(244,114,182,0.45), rgba(251,191,36,0.45), rgba(52,211,153,0.45), rgba(34,211,238,0.45), rgba(167,139,250,0.45), rgba(232,121,249,0.5))",
          }}
        />
      )}

      <motion.div
        animate={
          shake
            ? { x: [0, -8, 8, -6, 6, -3, 3, 0], y: [0, 5, -5, 3, -3, 2, -2, 0] }
            : { x: 0, y: 0 }
        }
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative z-10 flex w-full max-w-[780px] flex-col items-center px-4"
      >
        {/* Header */}
        <div className="mb-5 flex w-full max-w-[760px] items-center justify-between px-2">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-fg-500">
              Opening
            </span>
            <span className="text-lg font-semibold tracking-tight text-fg-100">{def.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-[11px] font-medium text-fg-400">
              {rewardLine(winner.rarity, usedFreeCase, method, caseKindLabel(def.kind))}
            </span>
            {phase === "spin" && (
              <button
                onClick={handleSkip}
                className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface/60 px-3 py-1.5 text-[11px] font-medium text-fg-300 transition-colors hover:bg-surface-hover"
              >
                <SkipForward className="size-3.5" /> Skip
              </button>
            )}
            {phase === "done" && (
              <button
                onClick={onClose}
                className="rounded-lg border border-border-subtle bg-surface/60 p-1.5 text-fg-400 transition-colors hover:bg-surface-hover hover:text-fg-100"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Roulette stage */}
        <div
          ref={viewportRef}
          className="relative w-full max-w-[760px] overflow-hidden rounded-2xl border border-border-strong bg-bg-950/80 shadow-2xl shadow-black/50"
          style={{ height: 192 }}
        >
          {/* center marker */}
          <div className="pointer-events-none absolute left-1/2 top-0 z-30 h-full w-px -translate-x-1/2">
            <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-accent-400 to-transparent" />
            <div className="absolute -left-[3px] top-2 h-2 w-2 rotate-45 border-t-2 border-l-2 border-accent-400" />
            <div className="absolute -left-[3px] bottom-2 h-2 w-2 rotate-45 border-b-2 border-r-2 border-accent-400" />
          </div>

          {/* strip */}
          <div ref={stripRef} className="absolute left-0 top-0 h-full will-change-transform">
            {strip.map((item) => {
              const isWinner = item.index === WIN_INDEX;
              return (
                <div
                  key={item.key}
                  className="absolute top-0 flex h-full items-center"
                  style={{ left: item.index * PITCH }}
                >
                  <div
                    ref={(el) => {
                      if (el) cardRefs.current.set(item.index, el);
                      else cardRefs.current.delete(item.index);
                    }}
                    className="relative flex h-[152px] w-[88px] shrink-0 flex-col items-center justify-center rounded-xl border border-border-subtle bg-surface/40 transition-transform duration-150"
                    style={
                      isWinner
                        ? { ["--winner-glow" as string]: glowColor, zIndex: 20 }
                        : undefined
                    }
                  >
                    {isWinner && limited && (
                      <div
                        aria-hidden
                        className="arcade-rainbow absolute -inset-px rounded-xl opacity-80"
                      />
                    )}
                    {item.item.type === "frame" && (
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/45 px-1 py-px text-[8px] font-bold uppercase tracking-wider text-fg-300">
                        Frame
                      </span>
                    )}
                    {isWinner && item.item.type === "cursor" ? (
                      <CursorFx
                        cursor={item.item}
                        size={64}
                        animated={phase !== "spin"}
                        reveal={phase !== "spin"}
                      />
                    ) : (
                      <ItemArt
                        item={item.item}
                        size={64}
                        className="relative drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]"
                      />
                    )}
                    <span className="relative mt-1.5 w-full truncate px-1 text-center text-[9px] font-medium text-fg-500">
                      {item.item.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* rarity glow bar while spinning */}
          <div
            className="pointer-events-none absolute inset-x-6 bottom-0 h-1 rounded-full opacity-70 transition-opacity duration-500"
            style={{
              background: `linear-gradient(90deg, transparent, ${glowColor}, transparent)`,
              boxShadow: `0 0 24px 2px ${glowColor}`,
            }}
          />

          {/* landing highlight frame */}
          {phase !== "spin" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 h-[152px] w-[88px] -translate-x-1/2 -translate-y-1/2 rounded-xl"
              style={{
                boxShadow: `0 0 0 2px ${glowColor}, 0 0 46px 10px ${glowColor}`,
              }}
            >
              {limited && (
                <div aria-hidden className="arcade-rainbow absolute -inset-1 rounded-2xl" />
              )}
            </motion.div>
          )}
        </div>

        {/* Reveal headline */}
        <div className="mt-6 flex min-h-[56px] items-center justify-center">
          <AnimatePresence>
            {phase === "landing" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.7, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -6 }}
                transition={{ type: "spring", stiffness: 260, damping: 16 }}
                className="flex flex-col items-center gap-1.5"
              >
                <RarityChip rarity={winner.rarity} withLabel className="text-[12px]" />
                <span className="text-xl font-bold tracking-tight text-fg-100">
                  {winner.name}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Done panel */}
        <AnimatePresence>
          {phase === "done" && (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="relative mt-2 w-full max-w-[460px] overflow-hidden rounded-2xl border border-border-strong bg-bg-900/90 p-5 backdrop-blur-xl"
              style={{
                boxShadow: `0 0 70px 4px color-mix(in srgb, ${glowColor} 35%, transparent)`,
                borderColor: `color-mix(in srgb, ${glowColor} 40%, transparent)`,
              }}
            >
              {limited && (
                <div aria-hidden className="arcade-rainbow absolute inset-0 opacity-25" />
              )}
              <div className="relative flex items-start gap-4">
                <div
                  className={cn(
                    "flex size-20 shrink-0 items-center justify-center rounded-xl",
                    premium && "animate-pulse",
                  )}
                  style={{
                    background: `radial-gradient(120% 120% at 50% 30%, ${winner.palette.from}, ${winner.palette.to})`,
                    boxShadow: `0 0 34px -2px ${glowColor}`,
                  }}
                >
{winner.type === "cursor" ? (
          <CursorFx cursor={winner} size={56} reveal />
        ) : (
          <ItemArt
            item={winner}
            size={56}
            className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)]"
          />
        )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-lg font-bold tracking-tight text-fg-100">
                      {winner.name}
                    </span>
                    {wasOwned ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-semibold text-fg-400">
                        <Layers className="size-3" /> Duplicate
                      </span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                        <Check className="size-3" /> New
                      </span>
                    )}
                  </div>
                  <RarityChip rarity={winner.rarity} withLabel className="mt-1" />
                  <span className="mt-1 inline-flex w-fit items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-500">
                    {winner.type === "frame" ? (
                      <>
                        <Layers className="size-3" /> Profile Frame
                      </>
                    ) : (
                      <>
                        <Check className="size-3" /> Cursor
                      </>
                    )}
                  </span>
                  <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-fg-400">
                    {winner.description}
                  </p>
                  <button
                    onClick={() => setView("collection")}
                    className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-accent-300 transition-colors hover:text-accent-200"
                  >
                    <Library className="size-3.5" /> Collection · {ownedCount} / {ITEM_TOTAL}
                  </button>
                  <p className="mt-1 text-[10px] text-fg-600">
                    {wasOwned
                      ? "Another copy stashed in your collection."
                      : `Added ${formatDate(Date.now())}`}
                  </p>
                </div>
              </div>
              <div className="relative mt-4 flex items-center gap-2">
                <button
                  onClick={handleEquip}
                  className="flex-1 rounded-lg bg-accent-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-accent-600/30 transition-all hover:bg-accent-500 active:scale-[0.98]"
                >
                  {winner.type === "frame" ? "Equip Frame" : "Equip Cursor"}
                </button>
                <button
                  onClick={handleContinue}
                  className="rounded-lg border border-border-subtle bg-surface px-4 py-2.5 text-[13px] font-medium text-fg-200 transition-colors hover:bg-surface-hover"
                >
                  Continue
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Skip hint */}
        <div className="mt-4 flex min-h-[18px] items-center justify-center">
          {phase === "spin" && (
            <motion.p
              key={skip ? "skip" : "spin"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[11px] text-fg-600"
            >
              {skip ? "Skipping…" : "Spinning the wheel…"}
            </motion.p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
