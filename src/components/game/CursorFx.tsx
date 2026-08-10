import { GAME_RARITY_ORDER, gameRarityMeta } from "@/game/catalog";
import { cn } from "@/lib/utils";
import type { GameCursor } from "@/game/types";

/**
 * CursorX Arcade — rarity-driven cursor animation.
 *
 * Every cursor gets a preview animation whose complexity is derived straight
 * from its rarity, so individual cursors never need manually configured FX:
 *   common     → barely-there glow + gentle float
 *   rare       → slow glow pulse + soft shimmer sweep
 *   epic       → stronger pulse, twinkling sparks and an orbiting accent
 *   legendary  → multi-layer premium FX (double orbit, flowing sheen, scan)
 *   limited    → most exclusive: holographic glitch, hue-shifting aura and
 *                an energy-trail ghost, layered on top of the legendary set
 *
 * The cursor's own naming/theme also flavors the effect (electricity, fire,
 * ice, cyber, cosmic, shadow), so two cursors of the same rarity still feel
 * distinct. All FX are pure CSS transforms/opacity — lightweight, GPU-cheap
 * and non-distracting.
 */

export type CursorTheme =
  | "lightning"
  | "fire"
  | "ice"
  | "cyber"
  | "cosmic"
  | "shadow"
  | "energy";

/** Ordered theme keyword table — first match wins, most specific first. */
const THEME_KEYWORDS: [CursorTheme, string[]][] = [
  ["fire", ["phoenix", "inferno", "flame", "blaze", "ember", "scorch"]],
  ["ice", ["frost", "crystal", "glacier", "ice"]],
  ["lightning", ["volt", "storm", "bolt", "ion", "lightning", "zap", "thunder"]],
  ["cyber", ["cyber", "circuit", "digital", "data", "binary", "synth", "matrix", "neon", "pixel", "holo", "holographic", "mecha", "vector", "code", "grid"]],
  ["cosmic", ["cosmic", "star", "solar", "lunar", "nova", "comet", "quantum", "gravity", "orbit", "nebula", "galaxy", "astral", "omega", "plasma", "rift", "prism", "hyper", "singularity"]],
  ["shadow", ["shadow", "void", "phantom", "ghost", "eclipse", "noir", "spectral"]],
];

/** Accent hue per theme — drives sparkles / orbits / scans (rarity still
 *  provides the dominant glow color). */
const THEME_ACCENT: Record<CursorTheme, string> = {
  lightning: "#7dd3fc",
  fire: "#fb923c",
  ice: "#a5f3fc",
  cyber: "#22d3ee",
  cosmic: "#c4b5fd",
  shadow: "#94a3b8",
  energy: "#fde047",
};

export function cursorTheme(cursor: GameCursor): CursorTheme {
  const name = cursor.name.toLowerCase();
  for (const [theme, keywords] of THEME_KEYWORDS) {
    if (keywords.some((kw) => name.includes(kw))) return theme;
  }
  return "energy";
}

interface SparkSpec {
  left: string;
  top: string;
  sx: string;
  sy: string;
}

const SPARKS: Record<string, SparkSpec[]> = {
  epic: [
    { left: "20%", top: "16%", sx: "-9px", sy: "-12px" },
    { left: "74%", top: "24%", sx: "11px", sy: "-9px" },
    { left: "28%", top: "72%", sx: "-7px", sy: "13px" },
  ],
  legendary: [
    { left: "18%", top: "18%", sx: "-10px", sy: "-13px" },
    { left: "72%", top: "20%", sx: "12px", sy: "-10px" },
    { left: "30%", top: "70%", sx: "-8px", sy: "14px" },
    { left: "68%", top: "78%", sx: "9px", sy: "12px" },
  ],
  limited: [
    { left: "16%", top: "20%", sx: "-11px", sy: "-14px" },
    { left: "70%", top: "16%", sx: "13px", sy: "-11px" },
    { left: "26%", top: "74%", sx: "-9px", sy: "15px" },
    { left: "66%", top: "80%", sx: "10px", sy: "12px" },
    { left: "48%", top: "12%", sx: "4px", sy: "-16px" },
  ],
};

/** Orbiting accent dots — phase-offset so they trail each other. */
function orbitCount(rarity: string): number {
  if (rarity === "legendary") return 2;
  if (rarity === "limited") return 3;
  return 1;
}

/**
 * Animated preview wrapper for a collectible cursor. Renders the cursor PNG
 * over rarity/theme FX layers. Use this anywhere a cursor is previewed
 * (collection, inventory, equipped spotlight, case reveals) — the animation is
 * derived from the item itself, so no per-item config is needed.
 */
export function CursorFx({
  cursor,
  size = 64,
  className,
  animated = true,
  reveal = false,
  caption,
}: {
  cursor: GameCursor;
  size?: number;
  className?: string;
  /** set false for static contexts (roulette filler cards), default true */
  animated?: boolean;
  /** entrance/reveal pulse for case winners */
  reveal?: boolean;
  /** optional caption rendered under the cursor (e.g. in reward previews) */
  caption?: string;
}) {
  const rarity = cursor.rarity;
  const theme = cursorTheme(cursor);
  const tier = GAME_RARITY_ORDER.indexOf(rarity);
  const meta = gameRarityMeta(rarity);
  const accent = THEME_ACCENT[theme];
  const glow = meta.glow[0];
  const limited = rarity === "limited";
  const orbCount = animated ? orbitCount(rarity) : 0;
  const sparks: SparkSpec[] = animated ? SPARKS[rarity] ?? [] : [];

  return (
    <span
      className={cn(
        "cursor-fx",
        `cursor-fx--${rarity}`,
        `cursor-fx-theme--${theme}`,
        !animated && "cursor-fx--static",
        reveal && "cursor-fx--reveal",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {/* ambient aura — rarity glow */}
      <span
        className="cursor-fx__aura"
        style={{
          background: `radial-gradient(58% 58% at 50% 46%, ${glow} 0%, transparent 72%)`,
        }}
      />
      {/* limited exclusive hue-shifting ring */}
      {limited && animated && (
        <span
          className="cursor-fx__halo"
          style={{
            background: `conic-gradient(from 90deg, ${glow}, #f472b6, #fbbf24, #34d399, #22d3ee, ${glow})`,
          }}
        />
      )}
      {/* flowing sheen / shimmer sweep (rare+) */}
      {tier >= 1 && animated && (
        <span
          className="cursor-fx__sheen"
          style={{
            background: `linear-gradient(105deg, transparent 30%, ${accent}59 50%, transparent 70%)`,
          }}
        />
      )}
      {/* holographic scan band (cyber, epic+) */}
      {theme === "cyber" && tier >= 2 && animated && (
        <span
          className="cursor-fx__scan"
          style={{
            background: `linear-gradient(180deg, transparent, ${accent}55, transparent)`,
          }}
        />
      )}
      {/* orbiting accents (epic+) */}
      {animated &&
        orbCount > 0 &&
        Array.from({ length: orbCount }, (_, i) => (
          <span
            key={`orb-${i}`}
            className="cursor-fx__orb"
            style={{
              background: accent,
              boxShadow: `0 0 6px 1px ${accent}`,
              ["--orb-r" as string]: `${Math.max(6, size * 0.52).toFixed(1)}px`,
              ["--oz" as string]: `${(i * 0.85).toFixed(2)}s`,
            }}
          />
        ))}
      {/* theme jewels (cosmic ring / shadow aura) */}
      {theme === "cosmic" && tier >= 3 && animated && (
        <span
          className="cursor-fx__ring"
          style={{
            borderColor: accent,
            boxShadow: `0 0 10px 0 ${accent}66 inset`,
            width: Math.max(12, size * 0.94),
            height: Math.max(12, size * 0.94),
          }}
        />
      )}
      {theme === "shadow" && tier >= 2 && animated && (
        <span className="cursor-fx__ember" style={{ background: accent }} />
      )}
      {/* twinkling sparks (epic+) */}
      {animated &&
        sparks.map((s, i) => (
          <span
            key={`spark-${i}`}
            className="cursor-fx__spark"
            style={{
              background: accent,
              boxShadow: `0 0 5px 0 ${accent}`,
              left: s.left,
              top: s.top,
              ["--sx" as string]: s.sx,
              ["--sy" as string]: s.sy,
              ["--sd" as string]: `${i * 0.6}s`,
            }}
          />
        ))}
      {/* holographic glitch layer (limited only) */}
      {limited && animated && <span className="cursor-fx__holo" />}
      {/* energy-trail ghost (limited only) */}
      {limited && animated && (
        <span
          className="cursor-fx__trail"
          style={{
            background: `radial-gradient(60% 60% at 50% 50%, ${glow}55, transparent 75%)`,
          }}
        />
      )}
      {/* the cursor image itself */}
      <img
        src={cursor.image}
        alt={caption ? undefined : cursor.name}
        draggable={false}
        className="cursor-fx__img"
        style={{ width: size, height: size }}
      />
      {caption && <span className="cursor-fx__caption">{caption}</span>}
    </span>
  );
}