import type { LucideIcon } from "lucide-react";
import {
  Gamepad2,
  Trophy,
  Cpu,
  Sparkles,
  Circle,
  Zap,
  Wand2,
} from "lucide-react";
import type { Rarity } from "@/lib/types";

/**
 * CursorX Originals catalog.
 *
 * A curated, built-in premium cursor collection. The catalog is pure data —
 * artwork is rendered by `src/features/originals/art.tsx`, and installation
 * rasterizes the SVG to real `.cur` files through `src/lib/cur.ts`. Keeping
 * the catalog data-driven is the marketplace-ready seam: a future remote
 * catalog can serve the same shape and only the data source changes.
 */

export type OriginalCategoryId =
  | "gaming"
  | "sports"
  | "cyberpunk"
  | "anime"
  | "minimal"
  | "animated"
  | "fantasy";

export interface OriginalCategory {
  id: OriginalCategoryId;
  name: string;
  description: string;
  icon: LucideIcon;
}

export const ORIGINAL_CATEGORIES: OriginalCategory[] = [
  { id: "gaming", name: "Gaming", description: "Esports energy and neon speed", icon: Gamepad2 },
  { id: "sports", name: "Sports", description: "Athletic 3D ball designs", icon: Trophy },
  { id: "cyberpunk", name: "Cyberpunk", description: "Holograms, grids, and hacker terminals", icon: Cpu },
  { id: "anime", name: "Anime", description: "Original shonen and kawaii energy", icon: Sparkles },
  { id: "minimal", name: "Minimal", description: "Clean, premium, elegant", icon: Circle },
  { id: "animated", name: "Animated", description: "Elemental fire, ice, and lightning", icon: Zap },
  { id: "fantasy", name: "Fantasy", description: "Magic, crystals, and the cosmos", icon: Wand2 },
];

export interface OriginalPackDef {
  /** stable catalog slug, e.g. "originals-basketball" */
  id: string;
  name: string;
  category: OriginalCategoryId;
  rarity: Rarity;
  tagline: string;
  description: string;
  /** bullet features shown on the card */
  features: string[];
  /** art key consumed by `renderArt` */
  art: string;
  /** featured on the dashboard (popular) */
  popular: boolean;
  /** "new release" timestamp (ms) */
  releasedAt: number;
  /** card gradient palette */
  palette: { from: string; to: string; glow: string };
  /** which system slots the pack maps */
  slots: ["arrow", "wait", "hand"];
}

const t = (day: number, month: number, year = 2026) =>
  new Date(year, month - 1, day).getTime();

export const ORIGINAL_PACKS: OriginalPackDef[] = [
  {
    id: "originals-basketball",
    name: "Basketball",
    category: "sports",
    rarity: "rare",
    tagline: "Dribble-ready orange leather",
    description:
      "A realistic 3D basketball cursor with orange leather shading, seam detail, and a warm ember trail as it moves.",
    features: ["3D sphere shading", "Seam detail", "Ember trail"],
    art: "basketball",
    popular: true,
    releasedAt: t(18, 6),
    palette: { from: "#7c2d12", to: "#431407", glow: "#f97316" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-football",
    name: "Football",
    category: "sports",
    rarity: "rare",
    tagline: "Match-night pitch energy",
    description:
      "A 3D football with classic pentagon panels, lit by stadium glow with a subtle green motion trail.",
    features: ["Pentagon panels", "Stadium glow", "Motion trail"],
    art: "football",
    popular: false,
    releasedAt: t(25, 6),
    palette: { from: "#14532d", to: "#052e16", glow: "#4ade80" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-racing",
    name: "Racing",
    category: "gaming",
    rarity: "epic",
    tagline: "Full throttle neon",
    description:
      "A futuristic racing cursor with carbon bodywork, cyan speed lines, and a checkered flag hint at the tail.",
    features: ["Carbon body", "Speed lines", "Checkered flag tail"],
    art: "racing",
    popular: true,
    releasedAt: t(10, 7),
    palette: { from: "#164e63", to: "#0b1220", glow: "#22d3ee" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-cyber-neon",
    name: "Cyber Neon",
    category: "cyberpunk",
    rarity: "legendary",
    tagline: "Holographic interface light",
    description:
      "A holographic cursor with blue-purple neon glow, digital particles, and a moving scanline for a futuristic UI feel.",
    features: ["Holographic body", "Scanline sweep", "Digital particles"],
    art: "cyber-neon",
    popular: true,
    releasedAt: t(2, 8),
    palette: { from: "#3b0764", to: "#172554", glow: "#a855f7" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-hacker",
    name: "Hacker",
    category: "cyberpunk",
    rarity: "epic",
    tagline: "Terminal green, matrix rain",
    description:
      "A dark terminal-style cursor with phosphor green glow, drifting matrix glyphs, and corner HUD brackets.",
    features: ["Matrix glyphs", "Terminal glow", "HUD brackets"],
    art: "hacker",
    popular: false,
    releasedAt: t(16, 7),
    palette: { from: "#052e16", to: "#020617", glow: "#22c55e" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-fire",
    name: "Fire",
    category: "animated",
    rarity: "epic",
    tagline: "Burning ember core",
    description:
      "A burning cursor with an animated flame tip, rising ember particles, and a red-orange glow that never cools.",
    features: ["Flame tip", "Ember particles", "Heat glow"],
    art: "fire",
    popular: true,
    releasedAt: t(8, 6),
    palette: { from: "#7c2d12", to: "#450a0a", glow: "#f97316" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-ice",
    name: "Ice",
    category: "animated",
    rarity: "epic",
    tagline: "Crystal frost and snow",
    description:
      "A frozen crystal cursor with icy blue glow, frost shards, and drifting snow particles for a winter chill.",
    features: ["Crystal facets", "Frost shards", "Snow particles"],
    art: "ice",
    popular: false,
    releasedAt: t(21, 6),
    palette: { from: "#0c4a6e", to: "#082f49", glow: "#7dd3fc" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-lightning",
    name: "Lightning",
    category: "animated",
    rarity: "legendary",
    tagline: "Bottled electric energy",
    description:
      "An electric cursor with a bright lightning bolt core, branching arcs, and a dazzling animated glow.",
    features: ["Bolt core", "Branching arcs", "Electric glow"],
    art: "lightning",
    popular: false,
    releasedAt: t(30, 7),
    palette: { from: "#422006", to: "#1c1917", glow: "#facc15" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-anime-energy",
    name: "Anime Energy",
    category: "anime",
    rarity: "epic",
    tagline: "Shonen power charging up",
    description:
      "An original shonen-style aura cursor with a white-hot core, blue-purple power glow, and radiating energy wisps.",
    features: ["Power aura", "Energy wisps", "Charging core"],
    art: "anime-energy",
    popular: true,
    releasedAt: t(12, 7),
    palette: { from: "#3b0764", to: "#1e1b4b", glow: "#a78bfa" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-cyber-anime",
    name: "Cyber Anime",
    category: "anime",
    rarity: "legendary",
    tagline: "Future Tokyo hologram",
    description:
      "A futuristic Japanese cyber aesthetic: pink-cyan hologram, tech grid, and HUD scanline over a dark body.",
    features: ["Pink-cyan hologram", "Tech grid", "HUD scanline"],
    art: "cyber-anime",
    popular: false,
    releasedAt: t(5, 8),
    palette: { from: "#4a044e", to: "#164e63", glow: "#f472b6" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-samurai",
    name: "Samurai",
    category: "anime",
    rarity: "epic",
    tagline: "Polished steel, honed edge",
    description:
      "A katana-inspired cursor in dark premium steel with a gold guard, blade shine, and small spark effects.",
    features: ["Steel blade", "Gold guard", "Spark effects"],
    art: "samurai",
    popular: false,
    releasedAt: t(20, 6),
    palette: { from: "#1e1b4b", to: "#292524", glow: "#fbbf24" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-magic-crystal",
    name: "Magic Crystal",
    category: "fantasy",
    rarity: "legendary",
    tagline: "Arcane violet spell light",
    description:
      "A fantasy magic cursor with a violet crystal core, faceted shine, floating particles, and spell light.",
    features: ["Crystal core", "Faceted shine", "Spell particles"],
    art: "magic-crystal",
    popular: true,
    releasedAt: t(9, 8),
    palette: { from: "#4c1d95", to: "#2e1065", glow: "#c4b5fd" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-ninja-shadow",
    name: "Ninja Shadow",
    category: "anime",
    rarity: "rare",
    tagline: "Silent, fast, unseen",
    description:
      "A black-and-red shadow cursor with drifting smoke trails and a razor-thin red accent for quick, quiet motion.",
    features: ["Shadow body", "Smoke trail", "Red accent"],
    art: "ninja-shadow",
    popular: false,
    releasedAt: t(27, 6),
    palette: { from: "#1c1917", to: "#0a0a0a", glow: "#ef4444" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-kawaii",
    name: "Kawaii",
    category: "anime",
    rarity: "common",
    tagline: "Pastel and friendly",
    description:
      "A cute original design in soft pastels with a tiny heart accent, sparkles, and a warm, friendly vibe.",
    features: ["Pastel body", "Heart accent", "Sparkles"],
    art: "kawaii",
    popular: true,
    releasedAt: t(3, 7),
    palette: { from: "#9d174d", to: "#701a47", glow: "#f9a8d4" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-minimal-light",
    name: "Minimal Light",
    category: "minimal",
    rarity: "common",
    tagline: "Apple-clean, elegant",
    description:
      "A clean premium white cursor with an elegant soft shadow and a crisp outline — pure, quiet, refined.",
    features: ["Clean silhouette", "Soft shadow", "Crisp outline"],
    art: "minimal-light",
    popular: false,
    releasedAt: t(15, 6),
    palette: { from: "#374151", to: "#1f2937", glow: "#e5e7eb" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-glass",
    name: "Glass",
    category: "minimal",
    rarity: "rare",
    tagline: "Translucent frosted edge",
    description:
      "A frosted-glass cursor with a translucent body, diagonal sheen highlight, and a bright rim light.",
    features: ["Frosted body", "Sheen highlight", "Rim light"],
    art: "glass",
    popular: false,
    releasedAt: t(24, 6),
    palette: { from: "#0f172a", to: "#334155", glow: "#e2e8f0" },
    slots: ["arrow", "wait", "hand"],
  },
  {
    id: "originals-celestial",
    name: "Celestial",
    category: "fantasy",
    rarity: "rare",
    tagline: "Starlight and deep space",
    description:
      "A deep-navy cosmos cursor with twinkling stars, a soft nebula swirl, and a gentle crescent moon accent.",
    features: ["Star field", "Nebula swirl", "Crescent moon"],
    art: "celestial",
    popular: false,
    releasedAt: t(13, 7),
    palette: { from: "#1e1b4b", to: "#0f172a", glow: "#818cf8" },
    slots: ["arrow", "wait", "hand"],
  },
];

export const ORIGINALS_COLLECTION = "CursorX Originals";

export function getOriginalPack(id: string): OriginalPackDef | undefined {
  return ORIGINAL_PACKS.find((p) => p.id === id);
}

export function getCategory(id: OriginalCategoryId): OriginalCategory {
  return ORIGINAL_CATEGORIES.find((c) => c.id === id) ?? ORIGINAL_CATEGORIES[0];
}
