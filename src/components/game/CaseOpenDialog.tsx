import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, SkipForward } from "lucide-react";
import { getCase, rollRarity } from "@/game/cases";
import { cursorPool, gameRarityMeta } from "@/game/catalog";
import { GameCursorArt } from "@/game/art";
import { RarityChip } from "@/components/game/RarityChip";
import { ParticleBurst } from "@/components/game/ParticleBurst";
import { useGameStore } from "@/store/game";
import { sfx } from "@/game/sounds";
import { formatDate } from "@/lib/utils";
import type { GameCursor, GameRarity, PayMethod } from "@/game/types";

const CARD_W = 96;
const WIN_INDEX = 7;
const STRIP_COUNT = 26;

function randomVisual(def: ReturnType<typeof getCase>): GameCursor {
  const d = def ?? getCase("rare-case")!;
  const rarity = rollRarity(d, 0);
  const pool = cursorPool(rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

function rewardLine(rarity: GameRarity, usedFreeCase: boolean, method: PayMethod) {
  return `${usedFreeCase ? "free case" : method === "minutes" ? "Minutes" : "Coins"} · ${gameRarityMeta(rarity).label}`;
}

/**
 * Premium case opening animation: an accelerating roulette that decelerates
 * onto the rolled cursor, then reveals it with rarity effects and particles.
 */
export function CaseOpenDialog({
  caseId,
  method,
  onClose,
}: {
  caseId: string;
  method: PayMethod;
  onClose: () => void;
}) {
  const def = getCase(caseId);
  const startOpen = useGameStore((s) => s.startOpen);
  const finishOpen = useGameStore((s) => s.finishOpen);
  const ownedIds = useGameStore((s) => s.owned.map((o) => o.id));

  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportW, setViewportW] = useState(720);
  const [phase, setPhase] = useState<"spin" | "reveal" | "done">("spin");
  const [winner, setWinner] = useState<GameCursor | null>(null);
  const [strip, setStrip] = useState<GameCursor[]>([]);
  const [fail, setFail] = useState<string | null>(null);
  const [skip, setSkip] = useState(false);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  const [wasOwned, setWasOwned] = useState(false);

  const target = -(WIN_INDEX * CARD_W) + viewportW / 2 - CARD_W / 2;

  // Charge + roll on mount (guarded against StrictMode double-invoke).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!def) {
      setFail("Unknown case.");
      return;
    }
    setWasOwned(ownedIds.includes?.(def.id) ?? false);
    const res = startOpen(caseId, method);
    if (!res.ok) {
      setFail(res.message);
      const t = window.setTimeout(onClose, 1600);
      return () => window.clearTimeout(t);
    }
    setWinner(res.winner);
    sfx.open();

    // Build the roulette strip (visuals only; the winner sits at WIN_INDEX).
    const cards: GameCursor[] = [];
    for (let i = 0; i < STRIP_COUNT; i++) {
      cards.push(i === WIN_INDEX ? res.winner : randomVisual(def));
    }
    setStrip(cards);
  }, []);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (el) setViewportW(el.clientWidth);
  }, []);

  // Tick sounds while spinning.
  useEffect(() => {
    if (phase !== "spin") return;
    const interval = setInterval(() => sfx.tick(), 160);
    return () => clearInterval(interval);
  }, [phase]);

  const handleLand = useCallback(() => {
    sfx.land();
    finishOpen();
    if (!winner) return;
    if (winner.rarity === "limited") sfx.limited();
    else if (winner.rarity === "legendary") sfx.legendary();
    else sfx.reveal(winner.rarity);
    setBurst({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    setPhase("reveal");
    const t = window.setTimeout(() => {
      setBurst(null);
      setPhase("done");
    }, 1900);
    return () => window.clearTimeout(t);
  }, [finishOpen, winner]);

  const handleEquip = () => {
    if (!winner) return;
    useGameStore.getState().equip(winner.id);
    onClose();
  };

  if (fail) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm">
        <div className="glass-strong rounded-2xl p-6 text-center">
          <span className="text-[14px] font-semibold text-danger">{fail}</span>
        </div>
      </div>
    );
  }

  if (!winner || strip.length === 0) return null;

  const meta = gameRarityMeta(winner.rarity);
  const isRareWin = winner.rarity === "legendary" || winner.rarity === "limited";

  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/75 backdrop-blur-md">
      {burst && <ParticleBurst colors={[...meta.glow, winner.palette.glow, "#ffffff"]} x={burst.x} y={burst.y} count={isRareWin ? 110 : 70} radius={isRareWin ? 200 : 130} />}

      {/* Case header */}
      <div className="mb-5 flex w-full max-w-[760px] items-center justify-between px-2">
        <div className="flex flex-col">
          <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-fg-500">
            Opening
          </span>
          <span className="text-lg font-semibold tracking-tight text-fg-100">{def?.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-[11px] font-medium text-fg-400">
            {rewardLine(winner.rarity, false, method)}
          </span>
          {phase === "spin" && (
            <button
              onClick={() => setSkip(true)}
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
        className="relative w-full max-w-[760px] overflow-hidden rounded-2xl border border-border-strong bg-bg-950/80 px-0 shadow-2xl shadow-black/50"
        style={{ height: 190 }}
      >
        {/* center marker */}
        <div className="pointer-events-none absolute left-1/2 top-0 z-20 h-full w-px -translate-x-1/2">
          <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-accent-400 to-transparent" />
          <div className="absolute -left-[3px] top-2 h-2 w-2 rotate-45 border-t-2 border-l-2 border-accent-400" />
          <div className="absolute -left-[3px] bottom-2 h-2 w-2 rotate-45 border-b-2 border-r-2 border-accent-400" />
        </div>

        <motion.div
          className="absolute top-0 flex h-full items-center gap-2 pl-0"
          style={{ left: 0 }}
          initial={{ x: 0 }}
          animate={{ x: target }}
          transition={
            skip
              ? { duration: 0.12, ease: "linear" }
              : { duration: 3.6, ease: [0.14, 0.72, 0.12, 1] }
          }
          onAnimationComplete={() => {
            if (phase === "spin") handleLand();
          }}
        >
          {strip.map((c, i) => (
            <div
              key={`${c.id}-${i}`}
              className="flex h-[150px] w-[88px] shrink-0 flex-col items-center justify-center rounded-xl border border-border-subtle bg-surface/40"
            >
              <GameCursorArt cursor={c} size={62} className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]" />
              <span className="mt-1.5 w-full truncate px-1 text-center text-[9px] font-medium text-fg-500">
                {c.name}
              </span>
            </div>
          ))}
        </motion.div>

        {/* rarity glow while spinning */}
        <div
          className="pointer-events-none absolute inset-x-6 bottom-0 h-1 rounded-full opacity-70 transition-opacity duration-500"
          style={{
            background: `linear-gradient(90deg, transparent, ${meta.glow[0]}, transparent)`,
            boxShadow: `0 0 24px 2px ${meta.glow[0]}`,
          }}
        />
      </div>

      {/* Reveal / result panel */}
      <AnimatePresence>
        {phase === "reveal" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className={`pointer-events-none mt-8 ${isRareWin ? "arcade-rare-reveal" : ""}`}
          >
            <div
              className="relative flex size-44 items-center justify-center rounded-3xl"
              style={{
                background: `radial-gradient(120% 120% at 50% 30%, ${winner.palette.from}, ${winner.palette.to})`,
                boxShadow: `0 0 60px 6px ${meta.glow[0]}`,
                border: `1px solid ${meta.glow[0]}`,
              }}
            >
              <GameCursorArt cursor={winner} size={110} className="drop-shadow-[0_14px_20px_rgba(0,0,0,0.5)]" />
            </div>
            <div className="mt-4 flex flex-col items-center gap-1">
              <RarityChip rarity={winner.rarity} withLabel className="text-[12px]" />
              <span className="mt-1 text-2xl font-bold tracking-tight text-fg-100">
                {winner.name}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Done panel */}
      <AnimatePresence>
        {phase === "done" && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 w-full max-w-[460px] rounded-2xl border border-border-strong bg-bg-900/90 p-5 backdrop-blur-xl"
            style={{
              boxShadow: `0 0 70px 4px color-mix(in srgb, ${meta.glow[0]} 35%, transparent)`,
              borderColor: `color-mix(in srgb, ${meta.glow[0]} 40%, transparent)`,
            }}
          >
            <div className="flex items-start gap-4">
              <div
                className="flex size-20 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background: `radial-gradient(120% 120% at 50% 30%, ${winner.palette.from}, ${winner.palette.to})`,
                }}
              >
                <GameCursorArt cursor={winner} size={56} className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-lg font-bold tracking-tight text-fg-100">
                    {winner.name}
                  </span>
                  {wasOwned && (
                    <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-semibold text-fg-400">
                      Duplicate
                    </span>
                  )}
                  {!wasOwned && (
                    <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                      <Check className="size-3" /> New
                    </span>
                  )}
                </div>
                <RarityChip rarity={winner.rarity} withLabel className="mt-1" />
                <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-fg-400">
                  {winner.description}
                </p>
                <p className="mt-2 text-[11px] text-fg-500">
                  {wasOwned ? "Another copy stashed in your collection." : `Added ${formatDate(Date.now())}`}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={handleEquip}
                className="flex-1 rounded-lg bg-accent-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-accent-600/30 transition-all hover:bg-accent-500 active:scale-[0.98]"
              >
                Equip Cursor
              </button>
              <button
                onClick={onClose}
                className="rounded-lg border border-border-subtle bg-surface px-4 py-2.5 text-[13px] font-medium text-fg-200 transition-colors hover:bg-surface-hover"
              >
                Keep it stored
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
