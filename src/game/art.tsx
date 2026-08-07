import { useId } from "react";
import type { GameCursor, MotifId } from "@/game/types";

/**
 * CursorX Arcade artwork.
 *
 * Every collectible cursor is rendered as an inline SVG pointer. The same
 * renderer powers grid cards, the case-opening roulette, the equipped-cursor
 * HUD, and (via `gameCursorSvg`) the app's actual OS cursor URL.
 *
 * Visual identity is deterministic: shape, motif and palette are all derived
 * from the cursor definition, so a cursor always looks the same everywhere.
 */

/** Pointer silhouette, tip at (7, 5) in a 64-unit box. */
const POINTER = "M7,5 L40,37 L27.5,38.5 L30,50 L20,45.8 L18.2,34.5 L6,42 Z";

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function particles(opts: { seed: number; n: number; color: string; rMin: number; rMax: number; cls?: string }) {
  let h = opts.seed;
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const parts: string[] = [];
  for (let i = 0; i < opts.n; i++) {
    const x = 8 + rand() * 34;
    const y = 6 + rand() * 44;
    const r = opts.rMin + rand() * (opts.rMax - opts.rMin);
    parts.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${opts.color}" opacity="0.7"${opts.cls ? ` class="${opts.cls}"` : ""}/>`,
    );
  }
  return parts.join("");
}

function sparkle(x: number, y: number, r: number, color: string, cls?: string) {
  return `<path d="M0,${-r} L${r * 0.3},${-r * 0.3} L${r},0 L${r * 0.3},${r * 0.3} L0,${r} L${-r * 0.3},${r * 0.3} L${-r},0 L${-r * 0.3},${-r * 0.3} Z" transform="translate(${x},${y})" fill="${color}"${cls ? ` class="${cls}"` : ""}/>`;
}

interface MotifCtx {
  glow: string;
  from: string;
  to: string;
  uid: string;
  seed: number;
}

type Motif = (c: MotifCtx) => string;

/* Shared pieces ------------------------------------------------------- */

function wing(_c: MotifCtx, flip: boolean, color: string) {
  const s = flip ? -1 : 1;
  return `<path d="M38,30 C44,24 46,16 43,8 C37,14 34,22 36,30 Z" fill="${color}" opacity="0.55" transform="scale(${s} 1)" transform-origin="40 20"/>`;
}

function trailLines(_c: MotifCtx, glow: string) {
  return [
    `<line x1="14" y1="38" x2="2" y2="30" stroke="${glow}" stroke-width="2" stroke-linecap="round" opacity="0.8" class="cx-trail"/>`,
    `<line x1="12" y1="44" x2="2" y2="40" stroke="${glow}" stroke-width="1.4" stroke-linecap="round" opacity="0.55" class="cx-trail" style="animation-delay:.3s"/>`,
  ].join("");
}

function holoBrackets(_c: MotifCtx, color: string) {
  return [
    `<path d="M9,9 h6 M9,9 v6" fill="none" stroke="${color}" stroke-width="1"/>`,
    `<path d="M34,32 v5 M34,32 h-5" fill="none" stroke="${color}" stroke-width="1"/>`,
  ].join("");
}

function scanlines(_c: MotifCtx, color: string) {
  return `<line x1="8" y1="28" x2="38" y2="40" stroke="${color}" stroke-width="1" opacity="0.5" class="cx-scan"/>`;
}

/* Generic motifs ------------------------------------------------------ */

const GENERIC_MOTIFS: Partial<Record<MotifId, Motif>> = {
  orbit: (c) =>
    [
      `<ellipse cx="22" cy="26" rx="12" ry="4.5" fill="none" stroke="${c.glow}" stroke-width="1" transform="rotate(-18 22 26)" opacity="0.7"/>`,
      `<circle cx="31" cy="23" r="2.2" fill="${c.glow}" class="cx-pulse"/>`,
      `<circle cx="12" cy="30" r="1.6" fill="${c.glow}" opacity="0.6"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-twinkle" }),
    ].join(""),
  wings: (c) =>
    [
      wing(c, true, c.glow),
      wing(c, false, c.glow),
      `<path d="M30,22 L36,20 L33,26 Z" fill="${c.glow}" opacity="0.8"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  ring: (c) =>
    [
      `<circle cx="20" cy="26" r="7" fill="none" stroke="${c.glow}" stroke-width="1.1" opacity="0.75"/>`,
      `<circle cx="20" cy="26" r="3" fill="none" stroke="${c.glow}" stroke-width="0.8" opacity="0.5" class="cx-pulse"/>`,
      sparkle(33, 20, 1.8, c.glow, "cx-twinkle"),
    ].join(""),
  spark: (c) =>
    [
      sparkle(20, 22, 3, c.glow, "cx-twinkle"),
      sparkle(30, 32, 2.2, c.glow, "cx-twinkle"),
      sparkle(14, 38, 1.6, c.glow, "cx-twinkle"),
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.5, rMax: 1.1, cls: "cx-float" }),
    ].join(""),
  grid: (c) =>
    [
      `<g stroke="${c.glow}" stroke-width="0.55" opacity="0.4">`,
      `<line x1="14" y1="8" x2="14" y2="48"/>`,
      `<line x1="22" y1="8" x2="22" y2="48"/>`,
      `<line x1="30" y1="8" x2="30" y2="48"/>`,
      `<line x1="8" y1="22" x2="40" y2="22"/>`,
      `<line x1="8" y1="32" x2="40" y2="32"/>`,
      `</g>`,
      scanlines(c, c.glow),
    ].join(""),
  trail: (c) =>
    [
      trailLines(c, c.glow),
      `<circle cx="28" cy="18" r="2.5" fill="none" stroke="${c.glow}" stroke-width="0.9" class="cx-pulse"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  halo: (c) =>
    [
      `<circle cx="22" cy="26" r="11" fill="none" stroke="${c.glow}" stroke-width="0.9" opacity="0.6" class="cx-pulse"/>`,
      `<circle cx="22" cy="26" r="15" fill="none" stroke="${c.glow}" stroke-width="0.5" opacity="0.35"/>`,
      `<path d="M22,10 C26,18 26,34 22,42" fill="none" stroke="${c.glow}" stroke-width="1.2" opacity="0.7"/>`,
    ].join(""),
  star: (c) =>
    [
      sparkle(24, 20, 2.6, c.glow, "cx-twinkle"),
      sparkle(33, 30, 1.8, c.glow, "cx-twinkle"),
      sparkle(15, 34, 1.5, c.glow, "cx-twinkle"),
      `<circle cx="29" cy="12" r="1" fill="${c.glow}" opacity="0.8"/>`,
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.4, rMax: 0.8, cls: "cx-twinkle" }),
    ].join(""),
  swirl: (c) =>
    [
      `<path d="M24,34 C30,30 34,24 32,18 C28,14 22,18 24,24 C25,27 28,27 28,23" fill="none" stroke="${c.glow}" stroke-width="1.1" stroke-linecap="round"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  shard: (c) =>
    [
      `<polygon points="26,14 32,24 27,34 21,30 20,20" fill="none" stroke="${c.glow}" stroke-width="1" class="cx-pulse"/>`,
      `<line x1="21" y1="26" x2="32" y2="22" stroke="${c.glow}" stroke-width="0.7" opacity="0.7"/>`,
      `<line x1="23" y1="32" x2="34" y2="30" stroke="${c.glow}" stroke-width="0.6" opacity="0.5"/>`,
    ].join(""),
};

/* Limited motifs ------------------------------------------------------ */

const LIMITED_MOTIFS: Partial<Record<MotifId, Motif>> = {
  dragon: (c) =>
    [
      wing(c, true, c.glow),
      wing(c, false, c.glow),
      `<path d="M22,16 C30,12 36,18 36,26 C36,34 28,40 20,42 C26,34 26,28 20,22 C17,19 17,17 22,16 Z" fill="none" stroke="${c.glow}" stroke-width="1.4"/>`,
      `<circle cx="34" cy="22" r="1.3" fill="${c.glow}"/>`,
      sparkle(30, 32, 1.6, c.glow, "cx-twinkle"),
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.5, rMax: 1.1, cls: "cx-float" }),
    ].join(""),
  blade: (c) =>
    [
      `<path d="M16,38 L38,15 L40,17 L18,40 Z" fill="${c.glow}" opacity="0.9"/>`,
      `<line x1="18" y1="40" x2="39" y2="17" stroke="#ffffff" stroke-width="1.1" opacity="0.9"/>`,
      `<path d="M14,42 C22,40 30,40 38,42" fill="none" stroke="${c.glow}" stroke-width="1" opacity="0.8"/>`,
      sparkle(34, 20, 1.8, c.glow, "cx-twinkle"),
    ].join(""),
  ghost: (c) =>
    [
      `<path d="M20,16 C28,14 36,20 36,30 C36,38 30,44 22,46 C20,40 22,36 20,32 C18,28 18,22 20,16 Z" fill="${c.glow}" opacity="0.25"/>`,
      `<circle cx="30" cy="28" r="1.4" fill="${c.glow}"/>`,
      `<circle cx="24" cy="36" r="1" fill="${c.glow}" opacity="0.7"/>`,
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  bolt: (c) =>
    [
      `<path d="M26,12 L18,26 L23,26 L19,38 L31,23 L25,23 L28,12 Z" fill="${c.glow}" class="cx-flicker"/>`,
      `<polyline points="31,20 36,25 31,25 37,33" fill="none" stroke="${c.glow}" stroke-width="0.8" opacity="0.7" class="cx-flicker" style="animation-delay:.2s"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.5, rMax: 1, cls: "cx-twinkle" }),
    ].join(""),
  galaxy: (c) =>
    [
      `<ellipse cx="24" cy="28" rx="12" ry="5" fill="none" stroke="${c.glow}" stroke-width="1.1" opacity="0.8" class="cx-spin" style="transform-origin:24px 28px"/>`,
      `<circle cx="24" cy="28" r="3.2" fill="#ffffff" opacity="0.9" class="cx-pulse"/>`,
      particles({ seed: c.seed, n: 6, color: c.glow, rMin: 0.4, rMax: 1, cls: "cx-twinkle" }),
    ].join(""),
  moon: (c) =>
    [
      `<circle cx="30" cy="22" r="7" fill="${c.glow}" opacity="0.9"/>`,
      `<circle cx="32.6" cy="20.4" r="6" fill="${c.to}"/>`,
      sparkle(14, 34, 1.8, c.glow, "cx-twinkle"),
      sparkle(20, 40, 1.3, c.glow, "cx-twinkle"),
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-twinkle" }),
    ].join(""),
  crystal: (c) =>
    [
      `<path d="M23,13 L30,19 L27,33 L19,34 L16,22 Z" fill="rgba(255,255,255,0.5)" class="cx-pulse"/>`,
      `<path d="M23,13 L20,22 M30,19 L27,33" stroke="${c.glow}" stroke-width="0.8" opacity="0.8"/>`,
      sparkle(15, 38, 1.8, c.glow, "cx-twinkle"),
      sparkle(34, 20, 1.6, c.glow, "cx-twinkle"),
    ].join(""),
  phantom: (c) =>
    [
      `<g opacity="0.7">`,
      `<rect x="12" y="16" width="14" height="6" fill="${c.glow}" class="cx-flicker"/>`,
      `<rect x="22" y="26" width="14" height="5" fill="${c.glow}" class="cx-flicker" style="animation-delay:.3s"/>`,
      `<rect x="10" y="36" width="12" height="5" fill="${c.glow}" class="cx-flicker" style="animation-delay:.5s"/>`,
      `</g>`,
      scanlines(c, c.glow),
    ].join(""),
  wolf: (c) =>
    [
      `<path d="M12,34 L16,24 L22,30 L26,24 L32,30 L38,22 L36,36 C30,42 20,42 12,36 Z" fill="none" stroke="${c.glow}" stroke-width="1.4"/>`,
      `<circle cx="18" cy="30" r="1.2" fill="${c.glow}"/>`,
      `<circle cx="29" cy="30" r="1.2" fill="${c.glow}"/>`,
      `<path d="M20,34 C24,37 28,37 32,34" fill="none" stroke="${c.glow}" stroke-width="1"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  frost: (c) =>
    [
      `<polygon points="26,20 30,26 26,32 22,26" fill="rgba(255,255,255,0.7)" class="cx-pulse" transform="rotate(14 26 26)"/>`,
      `<polygon points="15,34 19,41 13,44 10,38" fill="rgba(255,255,255,0.45)"/>`,
      `<polygon points="31,40 34,45 29,48 27,43" fill="rgba(255,255,255,0.35)"/>`,
      particles({ seed: c.seed, n: 5, color: "#ffffff", rMin: 0.5, rMax: 1, cls: "cx-twinkle" }),
    ].join(""),
  flame: (c) =>
    [
      `<path d="M28,46 C39,36 37,22 28,17 C32,28 25,31 21,37 C17,42 21,50 28,46 Z" fill="${c.glow}" class="cx-flicker"/>`,
      `<path d="M26,44 C33,38 32,29 26,25" fill="none" stroke="#fff7ed" stroke-width="1.2" class="cx-flicker" style="animation-delay:.15s"/>`,
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.6, rMax: 1.2, cls: "cx-float" }),
    ].join(""),
  hacker: (c) =>
    [
      holoBrackets(c, c.glow),
      `<g font-family="monospace" font-size="5" fill="${c.glow}" opacity="0.6">`,
      `<text x="13" y="20" class="cx-float">01</text>`,
      `<text x="22" y="30" class="cx-float" style="animation-delay:.4s">10</text>`,
      `<text x="15" y="40" class="cx-float" style="animation-delay:.8s">11</text>`,
      `</g>`,
      scanlines(c, c.glow),
    ].join(""),
  phoenix: (c) =>
    [
      wing(c, true, c.glow),
      wing(c, false, c.glow),
      `<path d="M24,38 C20,30 22,22 28,18 C30,26 28,32 24,38 Z" fill="${c.glow}" class="cx-pulse"/>`,
      `<path d="M22,40 C26,38 30,38 34,40 C31,42 25,42 22,40 Z" fill="${c.glow}" opacity="0.8"/>`,
      sparkle(30, 20, 1.8, c.glow, "cx-twinkle"),
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.5, rMax: 1, cls: "cx-float" }),
    ].join(""),
  glitch: (c) =>
    [
      `<g opacity="0.8">`,
      `<rect x="16" y="14" width="16" height="5" fill="${c.glow}" class="cx-flicker"/>`,
      `<rect x="10" y="24" width="20" height="4" fill="${c.glow}" class="cx-flicker" style="animation-delay:.25s"/>`,
      `<rect x="20" y="34" width="14" height="5" fill="${c.glow}" class="cx-flicker" style="animation-delay:.45s"/>`,
      `</g>`,
      `<line x1="8" y1="30" x2="38" y2="42" stroke="${c.glow}" stroke-width="1" opacity="0.6"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-twinkle" }),
    ].join(""),
  eye: (c) =>
    [
      `<ellipse cx="24" cy="28" rx="10" ry="6.5" fill="none" stroke="${c.glow}" stroke-width="1.4"/>`,
      `<circle cx="24" cy="28" r="4.5" fill="${c.glow}" class="cx-pulse"/>`,
      `<circle cx="24" cy="28" r="1.8" fill="#ffffff"/>`,
      `<path d="M14,28 C18,31 30,31 34,28" fill="none" stroke="${c.glow}" stroke-width="0.8" opacity="0.6"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.4, rMax: 0.8, cls: "cx-twinkle" }),
    ].join(""),
  matter: (c) =>
    [
      `<circle cx="24" cy="27" r="6" fill="${c.glow}" opacity="0.2" class="cx-pulse"/>`,
      `<path d="M16,26 C20,32 30,24 32,30" fill="none" stroke="${c.glow}" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>`,
      `<circle cx="30" cy="18" r="1.4" fill="${c.glow}" class="cx-twinkle"/>`,
      particles({ seed: c.seed, n: 5, color: c.glow, rMin: 0.4, rMax: 0.9, cls: "cx-float" }),
    ].join(""),
  titan: (c) =>
    [
      `<rect x="12" y="18" width="18" height="6" rx="2" fill="none" stroke="${c.glow}" stroke-width="1.1" opacity="0.85"/>`,
      `<circle cx="21" cy="21" r="1.2" fill="${c.glow}"/>`,
      `<circle cx="15" cy="21" r="1" fill="${c.glow}" opacity="0.6"/>`,
      `<circle cx="27" cy="21" r="1" fill="${c.glow}" opacity="0.6"/>`,
      `<path d="M28,40 L34,34" stroke="${c.glow}" stroke-width="1.4" stroke-linecap="round" opacity="0.7" class="cx-flicker"/>`,
      particles({ seed: c.seed, n: 3, color: c.glow, rMin: 0.5, rMax: 1, cls: "cx-float" }),
    ].join(""),
  ai: (c) =>
    [
      `<g fill="none" stroke="${c.glow}" stroke-width="0.8" opacity="0.7">`,
      `<line x1="20" y1="20" x2="30" y2="28"/>`,
      `<line x1="30" y1="28" x2="18" y2="36"/>`,
      `<line x1="20" y1="20" x2="14" y2="30"/>`,
      `</g>`,
      `<circle cx="20" cy="20" r="1.8" fill="${c.glow}" class="cx-pulse"/>`,
      `<circle cx="30" cy="28" r="1.8" fill="${c.glow}" class="cx-pulse" style="animation-delay:.3s"/>`,
      `<circle cx="18" cy="36" r="1.5" fill="${c.glow}" class="cx-pulse" style="animation-delay:.6s"/>`,
      `<circle cx="14" cy="30" r="1.2" fill="${c.glow}"/>`,
      scanlines(c, c.glow),
    ].join(""),
  blackhole: (c) =>
    [
      `<circle cx="25" cy="27" r="5" fill="#000" opacity="0.9"/>`,
      `<circle cx="25" cy="27" r="7.5" fill="none" stroke="${c.glow}" stroke-width="1.6" stroke-dasharray="6 4" class="cx-spin" style="transform-origin:25px 27px"/>`,
      `<circle cx="25" cy="27" r="11" fill="none" stroke="${c.glow}" stroke-width="0.7" opacity="0.5" class="cx-spin" style="animation-direction:reverse;transform-origin:25px 27px"/>`,
      particles({ seed: c.seed, n: 4, color: c.glow, rMin: 0.5, rMax: 1, cls: "cx-float" }),
    ].join(""),
};

const MOTIFS: Record<MotifId, Motif> = { ...LIMITED_MOTIFS, ...GENERIC_MOTIFS } as Record<
  MotifId,
  Motif
>;

export function renderGameCursor(cursor: GameCursor, size = 96, uid = cursor.id): string {
  const { from, to, glow } = cursor.palette;
  const motif = MOTIFS[cursor.motif] ?? MOTIFS.shard;
  const children = motif({ glow, from, to, uid, seed: hashSeed(cursor.id) });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">`,
    `<defs>`,
    `<linearGradient id="${uid}-body" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0%" stop-color="${from}"/>`,
    `<stop offset="100%" stop-color="${to}"/>`,
    `</linearGradient>`,
    `<filter id="${uid}-glow" x="-80%" y="-80%" width="260%" height="260%">`,
    `<feGaussianBlur stdDeviation="2.4"/>`,
    `</filter>`,
    `</defs>`,
    `<g opacity="0.9" filter="url(#${uid}-glow)">`,
    `<path d="${POINTER}" fill="${glow}" transform="translate(2.5,2.5)"/>`,
    `</g>`,
    `<clipPath id="${uid}-clip"><path d="${POINTER}"/></clipPath>`,
    `<g clip-path="url(#${uid}-clip)">`,
    `<path d="${POINTER}" fill="url(#${uid}-body)"/>`,
    children,
    `</g>`,
    `<path d="${POINTER}" fill="none" stroke="${glow}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>`,
    `</svg>`,
  ].join("");
}

/** Animated inline preview of a game cursor. */
export function GameCursorArt({
  cursor,
  size = 96,
  className,
}: {
  cursor: GameCursor;
  size?: number;
  className?: string;
}) {
  const autoUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <div
      aria-hidden
      className={className}
      dangerouslySetInnerHTML={{ __html: renderGameCursor(cursor, size, autoUid) }}
    />
  );
}

/** Raw SVG string — used to build the live OS cursor URL when equipped. */
export function gameCursorSvg(cursor: GameCursor): string {
  return renderGameCursor(cursor, 64, cursor.id);
}
