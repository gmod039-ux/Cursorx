import type { GameCursor, GameRarity, MotifId } from "@/game/types";

/**
 * CursorX Arcade — cursor catalog.
 *
 * The catalog is 100% data-driven and deterministic: the 20 Limited cursors
 * are hand-crafted, while Common / Rare / Epic / Legendary pools are generated
 * once at module load from a seeded RNG so every install shares the exact
 * same 200-cursor collection (rarity is permanent — it never changes).
 */

export const CURSOR_TOTAL = 200;

/* ------------------------------------------------------------------ */
/* Rarity metadata                                                     */
/* ------------------------------------------------------------------ */

export interface GameRarityMeta {
  id: GameRarity;
  label: string;
  short: string;
  text: string;
  border: string;
  bg: string;
  /** hex gradient used for glows / particles */
  glow: [string, string];
}

export const GAME_RARITIES: Record<GameRarity, GameRarityMeta> = {
  common: {
    id: "common",
    label: "Common",
    short: "COMMON",
    text: "text-slate-400",
    border: "border-slate-500/40",
    bg: "bg-slate-500/10",
    glow: ["#94a3b8", "#475569"],
  },
  rare: {
    id: "rare",
    label: "Rare",
    short: "RARE",
    text: "text-sky-300",
    border: "border-sky-400/50",
    bg: "bg-sky-400/10",
    glow: ["#38bdf8", "#0369a1"],
  },
  epic: {
    id: "epic",
    label: "Epic",
    short: "EPIC",
    text: "text-violet-300",
    border: "border-violet-400/50",
    bg: "bg-violet-400/10",
    glow: ["#a78bfa", "#7c3aed"],
  },
  legendary: {
    id: "legendary",
    label: "Legendary",
    short: "LEGENDARY",
    text: "text-amber-300",
    border: "border-amber-400/60",
    bg: "bg-amber-400/10",
    glow: ["#fbbf24", "#d97706"],
  },
  limited: {
    id: "limited",
    label: "Limited",
    short: "LIMITED",
    text: "text-fuchsia-300",
    border: "border-fuchsia-400/60",
    bg: "bg-fuchsia-500/10",
    glow: ["#e879f9", "#a21caf"],
  },
};

export const GAME_RARITY_ORDER: GameRarity[] = ["common", "rare", "epic", "legendary", "limited"];

export function gameRarityMeta(rarity: GameRarity): GameRarityMeta {
  return GAME_RARITIES[rarity] ?? GAME_RARITIES.common;
}

/* ------------------------------------------------------------------ */
/* Seeded helpers                                                      */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const c = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/* ------------------------------------------------------------------ */
/* Limited cursors — hand-crafted exclusives                           */
/* ------------------------------------------------------------------ */

const LIMITED: GameCursor[] = [
  {
    id: "game-cyber-dragon",
    name: "Cyber Dragon",
    tagline: "Bio-neon apex predator",
    description:
      "A living circuit dragon coiled around the pointer, breathing emerald plasma. Grows hotter the longer you hunt — the rarest drop in the game.",
    rarity: "limited",
    palette: { from: "#059669", to: "#022c22", glow: "#34d399" },
    motif: "dragon",
    limited: true,
  },
  {
    id: "game-neon-samurai",
    name: "Neon Samurai",
    tagline: "Honor forged in magenta",
    description:
      "A blade for the digital age. Neon edge, holo-scabbard, and a chrysanthemum sigil that pulses with every strike.",
    rarity: "limited",
    palette: { from: "#db2777", to: "#4c0519", glow: "#f472b6" },
    motif: "blade",
    limited: true,
  },
  {
    id: "game-ghost-protocol",
    name: "Ghost Protocol",
    tagline: "You were never here",
    description:
      "A phased silver cursor that flickers between dimensions. Underclocked, invisible on radar, impossible to catch.",
    rarity: "limited",
    palette: { from: "#94a3b8", to: "#1e293b", glow: "#e2e8f0" },
    motif: "ghost",
    limited: true,
  },
  {
    id: "game-quantum-arrow",
    name: "Quantum Arrow",
    tagline: "Observed = changed",
    description:
      "A superposition of arrows rendered simultaneously. Collapses into a single perfect shot the moment you click.",
    rarity: "limited",
    palette: { from: "#06b6d4", to: "#083344", glow: "#22d3ee" },
    motif: "bolt",
    limited: true,
  },
  {
    id: "game-void-blade",
    name: "Void Blade",
    tagline: "Cutting through the dark",
    description:
      "A blade folded in the gravity of a dying star. Its edge drinks light and leaves trails of pure nothingness.",
    rarity: "limited",
    palette: { from: "#4c1d95", to: "#0b0716", glow: "#a78bfa" },
    motif: "blade",
    limited: true,
  },
  {
    id: "game-galaxy-core",
    name: "Galaxy Core",
    tagline: "A universe at the tip",
    description:
      "A miniature spiral galaxy spinning inside the pointer, with a white-hot core and slow-burning nebulae.",
    rarity: "limited",
    palette: { from: "#7c3aed", to: "#0f0f2e", glow: "#818cf8" },
    motif: "galaxy",
    limited: true,
  },
  {
    id: "game-blood-moon",
    name: "Blood Moon",
    tagline: "Rises once a year",
    description:
      "A crimson lunar disc eclipsing the pointer. Owners swear the moon grows fuller with every legendary you chase.",
    rarity: "limited",
    palette: { from: "#dc2626", to: "#3f0a0a", glow: "#f87171" },
    motif: "moon",
    limited: true,
  },
  {
    id: "game-plasma-crystal",
    name: "Plasma Crystal",
    tagline: "Solidified lightning",
    description:
      "A jagged plasma crystal fused into the tip. Interior arcs discharge tiny violet storms on every move.",
    rarity: "limited",
    palette: { from: "#d946ef", to: "#2e1065", glow: "#e879f9" },
    motif: "crystal",
    limited: true,
  },
  {
    id: "game-digital-phantom",
    name: "Digital Phantom",
    tagline: "Half signal, half ghost",
    description:
      "A corrupted-frame specter rendered in unstable teal light. Half its body is still loading — permanently.",
    rarity: "limited",
    palette: { from: "#10b981", to: "#052e16", glow: "#6ee7b7" },
    motif: "phantom",
    limited: true,
  },
  {
    id: "game-cyber-wolf",
    name: "Cyber Wolf",
    tagline: "Alpha of the steel pack",
    description:
      "A titanium-framed wolf trailing the pointer, optics burning steel blue. Howls silently across the grid.",
    rarity: "limited",
    palette: { from: "#64748b", to: "#0f172a", glow: "#93c5fd" },
    motif: "wolf",
    limited: true,
  },
  {
    id: "game-frost-byte",
    name: "Frost Byte",
    tagline: "Colder than storage",
    description:
      "A byte of absolute zero. Every movement leaves a crystalline ice wake that shatters into snow.",
    rarity: "limited",
    palette: { from: "#7dd3fc", to: "#082f49", glow: "#a5f3fc" },
    motif: "frost",
    limited: true,
  },
  {
    id: "game-inferno-flame",
    name: "Inferno Flame",
    tagline: "Core of a dying star",
    description:
      "The pointer is the flame. White-hot at the heart, crimson at the tips, and it never, ever goes out.",
    rarity: "limited",
    palette: { from: "#f97316", to: "#450a0a", glow: "#fb923c" },
    motif: "flame",
    limited: true,
  },
  {
    id: "game-shadow-hacker",
    name: "Shadow Hacker",
    tagline: "Terminal green, zero trace",
    description:
      "A root-access cursor running on stolen root shells. Phosphor green glyphs stream down its edge in real time.",
    rarity: "limited",
    palette: { from: "#22c55e", to: "#020617", glow: "#4ade80" },
    motif: "hacker",
    limited: true,
  },
  {
    id: "game-golden-phoenix",
    name: "Golden Phoenix",
    tagline: "Reborn from every crash",
    description:
      "A gilded bird of flame. Dies in a shower of sparks, then rises from the ashes — just like your win streak.",
    rarity: "limited",
    palette: { from: "#f59e0b", to: "#451a03", glow: "#fbbf24" },
    motif: "phoenix",
    limited: true,
  },
  {
    id: "game-matrix-glitch",
    name: "Matrix Glitch",
    tagline: "The simulation is breaking",
    description:
      "A pointer that keeps desyncing from reality. Rain glyphs, chromatic tears, and a persistent feeling of being watched.",
    rarity: "limited",
    palette: { from: "#84cc16", to: "#0a0a0a", glow: "#a3e635" },
    motif: "glitch",
    limited: true,
  },
  {
    id: "game-cosmic-eye",
    name: "Cosmic Eye",
    tagline: "It is always watching",
    description:
      "An all-seeing iris of indigo light. Follows your cursor, anticipates your clicks, knows your drop rate.",
    rarity: "limited",
    palette: { from: "#6366f1", to: "#1e1b4b", glow: "#a5b4fc" },
    motif: "eye",
    limited: true,
  },
  {
    id: "game-dark-matter",
    name: "Dark Matter",
    tagline: "We only know it's there",
    description:
      "A pointer made of the universe's missing mass. You can't see it — you just know something is moving your cursor.",
    rarity: "limited",
    palette: { from: "#3f3f46", to: "#050505", glow: "#71717a" },
    motif: "matter",
    limited: true,
  },
  {
    id: "game-titan-cursor",
    name: "Titan Cursor",
    tagline: "Heavy-caliber pointer",
    description:
      "A slab of machined steel with an overclocked orange core. Unstoppable, unbreakable, unmistakable.",
    rarity: "limited",
    palette: { from: "#52525b", to: "#18181b", glow: "#fb923c" },
    motif: "titan",
    limited: true,
  },
  {
    id: "game-ai-singularity",
    name: "AI Singularity",
    tagline: "It learned to aim itself",
    description:
      "A self-improving cursor that already knows where you'll click before you do. Resistance is optimized.",
    rarity: "limited",
    palette: { from: "#06b6d4", to: "#2e1065", glow: "#22d3ee" },
    motif: "ai",
    limited: true,
  },
  {
    id: "game-black-hole-cursor",
    name: "Black Hole Cursor",
    tagline: "Nothing escapes it",
    description:
      "An event horizon with a golden accretion ring. Everything you drag across it — tabs, windows, hopes — gets consumed.",
    rarity: "limited",
    palette: { from: "#0a0a0a", to: "#1c1917", glow: "#facc15" },
    motif: "blackhole",
    limited: true,
  },
];

/* ------------------------------------------------------------------ */
/* Generated pools — deterministic across installs                     */
/* ------------------------------------------------------------------ */

const GENERIC_MOTIFS: MotifId[] = [
  "orbit",
  "wings",
  "ring",
  "spark",
  "grid",
  "trail",
  "halo",
  "star",
  "swirl",
  "shard",
];

const ADJ = [
  "Neon", "Cyber", "Quantum", "Hyper", "Shadow", "Plasma", "Digital", "Void",
  "Frost", "Inferno", "Titan", "Cosmic", "Dark", "Nova", "Storm", "Pixel",
  "Holo", "Synth", "Phantom", "Crimson", "Volt", "Zephyr", "Circuit", "Data",
  "Binary", "Ion", "Lunar", "Solar", "Crystal", "Gravity", "Pulse", "Rift",
  "Aurora", "Blade", "Vector", "Turbo", "Nano", "Mecha", "Zero", "Omega",
];

const NOUN = [
  "Cursor", "Arrow", "Dart", "Shard", "Core", "Spark", "Ember", "Wisp",
  "Ghost", "Falcon", "Viper", "Wolf", "Phoenix", "Samurai", "Dragon", "Blade",
  "Hammer", "Lance", "Orb", "Prism", "Crown", "Saber", "Rogue", "Sentry",
  "Raptor", "Drift", "Bolt", "Serpent", "Halo", "Matrix", "Echo", "Fang",
  "Comet", "Drone", "Rune", "Circuit", "Point", "Star", "Pulse", "Warden",
];

const DESCRIPTIONS: Record<GameRarity, string> = {
  common:
    "A reliable everyday pointer with a clean silhouette and steady motion. Every collection starts here.",
  rare:
    "A sharp design with a luminous edge and confident lines — visible across busy screens without slowing you down.",
  epic:
    "An exotic cursor charged with raw energy, trailing light as it moves. Built for players who demand presence.",
  legendary:
    "A masterpiece-tier pointer of extraordinary rarity. Its intricate glow is seen only by true collectors.",
  limited:
    "An exclusive Limited edition — a hand-crafted, once-per-collection cursor that defines a complete set.",
};

const TAGLINES: Record<GameRarity, string[]> = {
  common: ["Everyday reliability", "Clean and dependable", "The classic choice", "Smooth operator"],
  rare: ["Sharp and luminous", "Stand out, keep moving", "A cut above", "Bright and precise"],
  epic: ["Charged with energy", "Demand presence", "Light on the move", "Power you can see"],
  legendary: ["A sight few ever see", "Collector's pride", "Worth every minute", "Truly extraordinary"],
  limited: ["Once per collection", "Exclusive edition", "Rarest of the rare", "Define the set"],
};

interface TierSpec {
  count: number;
  rarity: GameRarity;
  seed: number;
  hue: number;
  sat: number;
}

const TIERS: TierSpec[] = [
  { count: 100, rarity: "common", seed: 1337, hue: 222, sat: 20 },
  { count: 50, rarity: "rare", seed: 4242, hue: 200, sat: 72 },
  { count: 25, rarity: "epic", seed: 9001, hue: 268, sat: 66 },
  { count: 5, rarity: "legendary", seed: 7777, hue: 42, sat: 80 },
];

function buildGenerated(): GameCursor[] {
  const used = new Set<string>(LIMITED.map((c) => c.name.toLowerCase()));
  const out: GameCursor[] = [];

  for (const tier of TIERS) {
    const rand = mulberry32(tier.seed);
    const motifPool = [...GENERIC_MOTIFS];
    for (let i = motifPool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [motifPool[i], motifPool[j]] = [motifPool[j], motifPool[i]];
    }

    let made = 0;
    let guard = 0;
    while (made < tier.count && guard < tier.count * 60) {
      guard++;
      const name = `${ADJ[Math.floor(rand() * ADJ.length)]} ${NOUN[Math.floor(rand() * NOUN.length)]}`;
      const lower = name.toLowerCase();
      if (used.has(lower)) continue;
      used.add(lower);

      const jitter = (rand() - 0.5) * 26;
      const h = tier.hue + jitter;
      const from = hslToHex(h, Math.min(100, tier.sat + 8), 34 + rand() * 16);
      const to = hslToHex(h, Math.min(100, tier.sat + 20), 7 + rand() * 6);
      const glow = hslToHex(h, Math.min(100, tier.sat + 10), 62 + rand() * 14);
      const tags = TAGLINES[tier.rarity];
      const id = `game-${slugify(name)}`;

      out.push({
        id,
        name,
        tagline: tags[Math.floor(rand() * tags.length)],
        description: DESCRIPTIONS[tier.rarity],
        rarity: tier.rarity,
        palette: { from, to, glow },
        motif: motifPool[made % motifPool.length],
      });
      made++;
    }
  }
  return out;
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export const LIMITED_CURSORS: GameCursor[] = LIMITED;

export const CURSORS: GameCursor[] = [...buildGenerated(), ...LIMITED];

export function getCursor(id: string): GameCursor {
  return CURSORS.find((c) => c.id === id) ?? CURSORS[0];
}

export function cursorPool(rarity: GameRarity): GameCursor[] {
  return CURSORS.filter((c) => c.rarity === rarity);
}

export function getCursorById(id: string): GameCursor | undefined {
  return CURSORS.find((c) => c.id === id);
}

export function isLimited(id: string): boolean {
  return LIMITED.some((c) => c.id === id);
}
