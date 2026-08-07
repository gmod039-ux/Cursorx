import { useId } from "react";

/**
 * CursorX Originals artwork.
 *
 * Every design is a themed cursor pointer rendered as inline SVG. The same
 * renderer drives two outputs:
 *
 *  1. Live previews (`OriginalArt`) — inline SVG with CSS-animated ambient
 *     effects (pulse, twinkle, float, scanline, …).
 *  2. Real `.cur` files — the SVG string is rasterized by `src/lib/cur.ts`.
 *     CSS animations are inert in an `<img>` context, so the crisp static
 *     base frame is captured, exactly what a system cursor needs.
 *
 * All designs are original — inspired by genres, not copied characters.
 */

export type ArtVariant = "arrow" | "wait" | "hand";

/** Themed cursor silhouette, tip at (7, 5) in a 64-unit box. */
const POINTER = "M7,5 L40,37 L27.5,38.5 L30,50 L20,45.8 L18.2,34.5 L6,42 Z";

/** Deterministic pseudo-random generator so particles stay stable across renders. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Generates `n` small circles within the pointer region. */
function particles(opts: {
  seed: string;
  n: number;
  color: string;
  rMin: number;
  rMax: number;
  cls?: string;
  opacity?: number;
}) {
  const rand = seeded(opts.seed);
  const parts: string[] = [];
  for (let i = 0; i < opts.n; i++) {
    const x = 8 + rand() * 34;
    const y = 6 + rand() * 44;
    const r = opts.rMin + rand() * (opts.rMax - opts.rMin);
    parts.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${opts.color}" opacity="${opts.opacity ?? 0.7}"${opts.cls ? ` class="${opts.cls}"` : ""}/>`,
    );
  }
  return parts.join("");
}

/** A 4-point sparkle/star marker. */
function sparkle(x: number, y: number, r: number, color: string, cls?: string) {
  return `<path d="M0,${-r} L${r * 0.3},${-r * 0.3} L${r},0 L${r * 0.3},${r * 0.3} L0,${r} L${-r * 0.3},${r * 0.3} L${-r},0 L${-r * 0.3},${-r * 0.3} Z" transform="translate(${x},${y})" fill="${color}"${cls ? ` class="${cls}"` : ""}/>`;
}

interface DesignSpec {
  fill: [string, string];
  glow: string;
  stroke: string;
  defs?: (uid: string) => string;
  children: (uid: string) => string;
}

const DESIGNS: Record<string, DesignSpec> = {
  basketball: {
    fill: ["#ffa23a", "#c2410c"],
    glow: "#f97316",
    stroke: "rgba(255,255,255,0.45)",
    children: () =>
      [
        `<ellipse cx="19" cy="15" rx="7" ry="3.6" fill="rgba(255,255,255,0.4)" transform="rotate(-24 19 15)"/>`,
        `<path d="M9,11 C18,24 29,31 40,38" fill="none" stroke="#431407" stroke-width="1.5" opacity="0.85"/>`,
        `<path d="M11,38 C22,24 32,14 39,13" fill="none" stroke="#431407" stroke-width="1.5" opacity="0.85"/>`,
        `<path d="M22,12 C24,24 24,36 22,49" fill="none" stroke="#431407" stroke-width="1.1" opacity="0.6"/>`,
        particles({ seed: "ball", n: 4, color: "#ffd9a8", rMin: 0.5, rMax: 1.1, cls: "cx-twinkle" }),
      ].join(""),
  },

  football: {
    fill: ["#ffffff", "#cbd5e1"],
    glow: "#4ade80",
    stroke: "rgba(255,255,255,0.8)",
    children: () =>
      [
        `<path d="M23,22 l4.5,-3 l4.5,3 l-1.6,5.4 l-5.8,0 Z" fill="#0f172a" transform="rotate(-38 27.5 23)"/>`,
        `<path d="M14,26 C22,28 34,30 40,34" fill="none" stroke="#475569" stroke-width="1.2"/>`,
        `<path d="M18,14 C26,24 32,36 33,46" fill="none" stroke="#475569" stroke-width="1.2"/>`,
        `<path d="M24,11 C26,21 26,33 24,48" fill="none" stroke="#475569" stroke-width="1"/>`,
        particles({ seed: "foot", n: 3, color: "#86efac", rMin: 0.5, rMax: 1, cls: "cx-float" }),
        `<circle cx="38" cy="12" r="1" fill="#4ade80" opacity="0.7" class="cx-twinkle"/>`,
      ].join(""),
  },

  racing: {
    fill: ["#334155", "#0b1220"],
    glow: "#22d3ee",
    stroke: "#67e8f9",
    children: () =>
      [
        `<g class="cx-trail" opacity="0.85">`,
        `<line x1="14" y1="38" x2="2" y2="30" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round"/>`,
        `<line x1="12" y1="44" x2="2" y2="40" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`,
        `</g>`,
        `<path d="M24,38 l2.6,-2.4 l2.2,2.8 l-1,3.4 l-3,1.2 Z" fill="#0ea5e9" opacity="0.9"/>`,
        `<rect x="26.5" y="40" width="4.5" height="4" fill="none" stroke="#f8fafc" stroke-width="0.8" transform="rotate(-40 28.8 42)"/>`,
        particles({ seed: "race", n: 3, color: "#a5f3fc", rMin: 0.5, rMax: 1, cls: "cx-twinkle" }),
      ].join(""),
  },

  "cyber-neon": {
    fill: ["#0e7490", "#6d28d9"],
    glow: "#a855f7",
    stroke: "#67e8f9",
    children: () =>
      [
        `<rect x="12" y="12" width="22" height="22" fill="none" stroke="rgba(103,232,249,0.55)" stroke-width="0.7" transform="rotate(-6 23 23)"/>`,
        `<g class="cx-scan" opacity="0.5">`,
        `<line x1="8" y1="26" x2="40" y2="34" stroke="#67e8f9" stroke-width="1"/>`,
        `</g>`,
        particles({ seed: "cyber", n: 6, color: "#e9d5ff", rMin: 0.5, rMax: 1.2, cls: "cx-twinkle" }),
        `<line x1="10" y1="30" x2="36" y2="42" stroke="rgba(167,139,250,0.5)" stroke-width="1.2"/>`,
      ].join(""),
  },

  hacker: {
    fill: ["#04120a", "#020a05"],
    glow: "#22c55e",
    stroke: "#4ade80",
    children: () =>
      [
        `<g font-family="monospace" font-size="5" fill="#4ade80" opacity="0.55">`,
        `<text x="14" y="16" class="cx-float">01</text>`,
        `<text x="22" y="26" class="cx-float" style="animation-delay:.4s">10</text>`,
        `<text x="17" y="38" class="cx-float" style="animation-delay:.8s">01</text>`,
        `</g>`,
        `<path d="M9,9 h6 M9,9 v6" fill="none" stroke="#4ade80" stroke-width="0.9"/>`,
        `<path d="M35,32 v5 M35,32 h-5" fill="none" stroke="#4ade80" stroke-width="0.9"/>`,
        `<line x1="8" y1="30" x2="36" y2="42" stroke="#22c55e" stroke-width="0.8" opacity="0.5" class="cx-scan"/>`,
        particles({ seed: "hacker", n: 3, color: "#86efac", rMin: 0.4, rMax: 0.9, cls: "cx-twinkle" }),
      ].join(""),
  },

  fire: {
    fill: ["#ff9e2c", "#c2410c"],
    glow: "#f97316",
    stroke: "#fdba74",
    children: () =>
      [
        `<path d="M28,46 C39,36 37,22 28,17 C32,28 25,31 21,37 C17,42 21,50 28,46 Z" fill="#ffd166" class="cx-flicker"/>`,
        `<path d="M26,44 C33,38 32,29 26,25" fill="none" stroke="#fff7ed" stroke-width="1.2" class="cx-flicker" style="animation-delay:.15s"/>`,
        particles({ seed: "fire", n: 5, color: "#fdba74", rMin: 0.6, rMax: 1.3, cls: "cx-float" }),
      ].join(""),
  },

  ice: {
    fill: ["#e0f2fe", "#0ea5e9"],
    glow: "#7dd3fc",
    stroke: "#ffffff",
    children: () =>
      [
        `<polygon points="26,20 30,26 26,32 22,26" fill="rgba(255,255,255,0.7)" transform="rotate(18 26 26)"/>`,
        `<polygon points="16,34 20,41 14,44 11,38" fill="rgba(255,255,255,0.45)"/>`,
        `<polygon points="32,40 35,45 30,48 28,43" fill="rgba(255,255,255,0.35)"/>`,
        `<path d="M20,14 L28,18 L24,26 L17,22 Z" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="0.8"/>`,
        particles({ seed: "ice", n: 5, color: "#ffffff", rMin: 0.5, rMax: 1, cls: "cx-twinkle" }),
      ].join(""),
  },

  lightning: {
    fill: ["#334155", "#1e293b"],
    glow: "#facc15",
    stroke: "#fde047",
    children: () =>
      [
        `<path d="M25,12 L17,27 L23,27 L19,40 L32,23 L25.5,23 L29,12 Z" fill="#facc15" class="cx-flicker"/>`,
        `<polyline points="30,20 35,26 30,26 36,34" fill="none" stroke="#fde047" stroke-width="0.9" opacity="0.8" class="cx-flicker" style="animation-delay:.2s"/>`,
        `<polyline points="14,30 10,34 15,34 12,40" fill="none" stroke="#fde047" stroke-width="0.8" opacity="0.6" class="cx-flicker" style="animation-delay:.35s"/>`,
        particles({ seed: "bolt", n: 4, color: "#fef08a", rMin: 0.5, rMax: 1.1, cls: "cx-twinkle" }),
      ].join(""),
  },

  "anime-energy": {
    fill: ["#c7d2fe", "#7c3aed"],
    glow: "#a78bfa",
    stroke: "#e9d5ff",
    children: () =>
      [
        `<circle cx="24" cy="27" r="8" fill="#ffffff" class="cx-pulse"/>`,
        `<path d="M22,10 C28,16 28,24 24,30" fill="none" stroke="#c4b5fd" stroke-width="1.6" class="cx-float" opacity="0.85"/>`,
        `<path d="M32,16 C28,22 30,30 34,36" fill="none" stroke="#a78bfa" stroke-width="1.4" class="cx-float" style="animation-delay:.3s" opacity="0.7"/>`,
        `<path d="M14,22 C18,26 16,32 12,36" fill="none" stroke="#fda4af" stroke-width="1.3" class="cx-float" style="animation-delay:.5s" opacity="0.7"/>`,
        particles({ seed: "anime", n: 4, color: "#ede9fe", rMin: 0.5, rMax: 1.1, cls: "cx-twinkle" }),
      ].join(""),
  },

  "cyber-anime": {
    fill: ["#1e1b4b", "#4a044e"],
    glow: "#f472b6",
    stroke: "#f9a8d4",
    children: () =>
      [
        `<g stroke="rgba(103,232,249,0.4)" stroke-width="0.6">`,
        `<line x1="14" y1="8" x2="14" y2="48"/>`,
        `<line x1="24" y1="8" x2="24" y2="48"/>`,
        `<line x1="34" y1="8" x2="34" y2="48"/>`,
        `</g>`,
        `<g class="cx-scan" opacity="0.5"><line x1="8" y1="24" x2="40" y2="30" stroke="#f472b6" stroke-width="1"/></g>`,
        `<path d="M10,10 h6 M10,10 v6" fill="none" stroke="#f472b6" stroke-width="1"/>`,
        `<path d="M34,38 h6 M34,38 v6" fill="none" stroke="#22d3ee" stroke-width="1"/>`,
        particles({ seed: "cyberanime", n: 5, color: "#fbcfe8", rMin: 0.5, rMax: 1.1, cls: "cx-twinkle" }),
      ].join(""),
  },

  samurai: {
    fill: ["#e2e8f0", "#64748b"],
    glow: "#fbbf24",
    stroke: "#f8fafc",
    children: () =>
      [
        `<path d="M14,38 L36,16 L38,18 L16,40 Z" fill="#fbbf24" opacity="0.9"/>`,
        `<line x1="16" y1="40" x2="38" y2="18" stroke="#ffffff" stroke-width="1.1"/>`,
        `<path d="M18,42 C24,40 30,40 36,42" fill="none" stroke="#fde68a" stroke-width="0.9" opacity="0.8"/>`,
        `<path d="M12,14 l2,-2 l2,2 l-2,2 Z" fill="#fef08a" class="cx-twinkle"/>`,
        sparkle(33, 38, 2.2, "#fde68a", "cx-twinkle"),
        particles({ seed: "samurai", n: 2, color: "#fef9c3", rMin: 0.5, rMax: 0.9, cls: "cx-float" }),
      ].join(""),
  },

  "magic-crystal": {
    fill: ["#c4b5fd", "#6d28d9"],
    glow: "#a78bfa",
    stroke: "#ede9fe",
    children: () =>
      [
        `<path d="M23,14 L30,20 L27,32 L20,33 L17,22 Z" fill="rgba(255,255,255,0.55)" class="cx-pulse"/>`,
        `<path d="M23,14 L20,22 M30,20 L27,32" stroke="#7c3aed" stroke-width="0.8" opacity="0.7"/>`,
        `<path d="M17,44 C24,42 30,42 36,44" fill="none" stroke="#e9d5ff" stroke-width="1" opacity="0.6"/>`,
        sparkle(15, 16, 2, "#f5f3ff", "cx-twinkle"),
        sparkle(34, 40, 1.8, "#e9d5ff", "cx-twinkle"),
        particles({ seed: "magic", n: 4, color: "#f5f3ff", rMin: 0.5, rMax: 1, cls: "cx-float" }),
      ].join(""),
  },

  "ninja-shadow": {
    fill: ["#1c1917", "#09090b"],
    glow: "#ef4444",
    stroke: "#7f1d1d",
    children: () =>
      [
        `<path d="M8,38 C16,42 26,42 36,38" fill="none" stroke="#ef4444" stroke-width="1.6" opacity="0.9"/>`,
        `<circle cx="30" cy="22" r="6" fill="none" stroke="#ef4444" stroke-width="1" opacity="0.5" class="cx-pulse"/>`,
        `<g fill="#a8a29e" opacity="0.5">`,
        `<circle cx="12" cy="16" r="2" class="cx-float"/>`,
        `<circle cx="18" cy="10" r="1.4" class="cx-float" style="animation-delay:.3s"/>`,
        `<circle cx="36" cy="30" r="1.6" class="cx-float" style="animation-delay:.6s"/>`,
        `</g>`,
        sparkle(24, 40, 1.6, "#fecaca", "cx-twinkle"),
      ].join(""),
  },

  kawaii: {
    fill: ["#ffe4ec", "#f9a8d4"],
    glow: "#f9a8d4",
    stroke: "#ffffff",
    children: () =>
      [
        `<path d="M20,24 c0,-3.4 3.4,-3.4 3.4,-1.2 c0,-2.2 3.4,-2.2 3.4,1.2 c0,3.6 -3.4,5 -6.8,4 Z" fill="#ec4899" class="cx-pulse" transform="translate(3,8)"/>`,
        sparkle(14, 16, 1.8, "#ffffff", "cx-twinkle"),
        sparkle(34, 40, 1.6, "#fdf2f8", "cx-twinkle"),
        particles({ seed: "kawaii", n: 4, color: "#fdf2f8", rMin: 0.5, rMax: 1, cls: "cx-float" }),
      ].join(""),
  },

  "minimal-light": {
    fill: ["#ffffff", "#e2e8f0"],
    glow: "rgba(15,23,42,0.35)",
    stroke: "#94a3b8",
    children: () =>
      [
        `<path d="M7,5 L40,37 L18.2,34.5 L20,45.8" fill="none" stroke="rgba(148,163,184,0.5)" stroke-width="1.2" stroke-linejoin="round"/>`,
      ].join(""),
  },

  glass: {
    fill: ["rgba(255,255,255,0.42)", "rgba(255,255,255,0.1)"],
    glow: "rgba(255,255,255,0.35)",
    stroke: "rgba(255,255,255,0.85)",
    children: () =>
      [
        `<path d="M10,12 L38,34" stroke="rgba(255,255,255,0.75)" stroke-width="4" stroke-linecap="round" opacity="0.35"/>`,
        `<path d="M14,16 L34,33" stroke="rgba(255,255,255,0.9)" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>`,
        `<line x1="9" y1="38" x2="34" y2="44" stroke="rgba(255,255,255,0.5)" stroke-width="1" opacity="0.5"/>`,
      ].join(""),
  },

  celestial: {
    fill: ["#312e81", "#0f172a"],
    glow: "#818cf8",
    stroke: "#a5b4fc",
    children: () =>
      [
        `<ellipse cx="26" cy="30" rx="10" ry="7" fill="#6366f1" opacity="0.25" class="cx-pulse"/>`,
        `<circle cx="30" cy="18" r="4.5" fill="#e0e7ff" opacity="0.9"/>`,
        `<circle cx="32.4" cy="16.6" r="4" fill="#312e81"/>`,
        particles({ seed: "celestial", n: 7, color: "#f5f3ff", rMin: 0.4, rMax: 1, cls: "cx-twinkle" }),
        sparkle(16, 40, 1.6, "#e0e7ff", "cx-twinkle"),
      ].join(""),
  },
};

/** Per-variant overlay drawn on top of the pointer silhouette. */
function variantOverlay(variant: ArtVariant, glow: string): string {
  if (variant === "wait") {
    return `<circle class="cx-spin" cx="27" cy="44" r="8" fill="none" stroke="${glow}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="13 38" transform-origin="27px 44px"/>`;
  }
  if (variant === "hand") {
    return `<circle cx="20" cy="33" r="16" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="1" stroke-dasharray="2 4" class="cx-pulse"/>`;
  }
  return "";
}

/**
 * Renders one cursor design to an SVG string.
 *
 * @param art design key (see `ORIGINAL_PACKS`)
 * @param variant slot variant: base, busy spinner, or hand hint
 * @param size pixel width/height of the viewBox
 * @param uid unique id prefix for gradient/filter references
 */
export function renderArt(
  art: string,
  variant: ArtVariant = "arrow",
  size = 64,
  uid = art,
): string {
  const design = DESIGNS[art] ?? DESIGNS["cyber-neon"];
  const fill = design.fill as [string, string];
  const defs = design.defs ? design.defs(uid) : "";
  const children = design.children(uid);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">`,
    `<defs>`,
    `<linearGradient id="${uid}-body" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0%" stop-color="${fill[0]}"/>`,
    `<stop offset="100%" stop-color="${fill[1]}"/>`,
    `</linearGradient>`,
    `<filter id="${uid}-glow" x="-60%" y="-60%" width="220%" height="220%">`,
    `<feGaussianBlur stdDeviation="2.2"/>`,
    `</filter>`,
    defs,
    `</defs>`,
    `<g opacity="0.9" filter="url(#${uid}-glow)">`,
    `<path d="${POINTER}" fill="${design.glow}" transform="translate(2.5,2.5)"/>`,
    `</g>`,
    `<clipPath id="${uid}-clip"><path d="${POINTER}"/></clipPath>`,
    `<g clip-path="url(#${uid}-clip)">`,
    `<path d="${POINTER}" fill="url(#${uid}-body)"/>`,
    children,
    `</g>`,
    `<path d="${POINTER}" fill="none" stroke="${design.stroke}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>`,
    variantOverlay(variant, design.glow),
    `</svg>`,
  ].join("");
}

/**
 * Inline animated preview of a design. Uses a unique id per instance so
 * gradient/filter references never collide across a rendered grid.
 */
export function OriginalArt({
  art,
  variant = "arrow",
  size = 96,
  className,
}: {
  art: string;
  variant?: ArtVariant;
  size?: number;
  className?: string;
}) {
  const autoUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <div
      aria-hidden
      className={className}
      dangerouslySetInnerHTML={{ __html: renderArt(art, variant, size, autoUid) }}
    />
  );
}
