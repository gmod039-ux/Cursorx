#!/usr/bin/env node
/**
 * Scans `public/cursors/` and `public/profile-frames/` for the item PNGs and
 * emits `src/game/manifest.generated.ts` — a fully typed, deterministic item
 * manifest consumed by the Arcade catalog.
 *
 * Every item in the game is derived from the files actually present on disk, so
 * adding/removing a PNG and re-running this script (it is wired into `predev`
 * and `prebuild`) is all that is needed to update the collection. Item id,
 * name, rarity and palette are all stable hashes of the source file name.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src", "game", "manifest.generated.ts");

const CURSOR_DIR = join(ROOT, "public", "cursors");
const FRAME_DIR = join(ROOT, "public", "profile-frames");

const RARITY_RE = /-(common|rare|epic|legendary|limited)\.png$/i;
const PNG_RE = /\.png$/i;

/** Fallback transparent-center fraction used when a PNG can't be decoded. */
const HOLE_FALLBACK = { holeX: 0.55, holeY: 0.58 };

/** Rarity visual metadata — mirrors the runtime catalog so palettes are tagged
 *  by rarity even in the generated data (keeps card art consistent). */
const RARITY_GLOW = {
  common: ["#94a3b8", "#475569", "#cbd5e1"],
  rare: ["#38bdf8", "#0369a1", "#7dd3fc"],
  epic: ["#a78bfa", "#7c3aed", "#c4b5fd"],
  legendary: ["#fbbf24", "#d97706", "#fde68a"],
  limited: ["#e879f9", "#a21caf", "#f0abfc"],
};

const TAGLINES = {
  common: ["Everyday reliability", "Clean and dependable", "The classic choice", "Smooth operator"],
  rare: ["Sharp and luminous", "Stand out, keep moving", "A cut above", "Bright and precise"],
  epic: ["Charged with energy", "Demand presence", "Light on the move", "Power you can see"],
  legendary: ["A sight few ever see", "Collector's pride", "Worth every minute", "Truly extraordinary"],
  limited: ["Once per collection", "Exclusive edition", "Rarest of the rare", "Define the set"],
};

const DESCRIPTIONS = {
  common:
    "A reliable everyday item with a clean silhouette and steady presence. Every collection starts here.",
  rare:
    "A sharp design with a luminous edge and confident lines — visible across busy screens without slowing you down.",
  epic:
    "An exotic item charged with raw energy, trailing light as it moves. Built for players who demand presence.",
  legendary:
    "A masterpiece-tier item of extraordinary rarity. Its intricate glow is seen only by true collectors.",
  limited:
    "An exclusive Limited edition — a hand-crafted, once-per-collection item that defines a complete set.",
};

const CURSOR_ADJ = [
  "Neon", "Cyber", "Quantum", "Hyper", "Shadow", "Plasma", "Digital", "Void",
  "Frost", "Inferno", "Titan", "Cosmic", "Dark", "Nova", "Storm", "Pixel",
  "Holo", "Synth", "Phantom", "Crimson", "Volt", "Zephyr", "Circuit", "Data",
  "Binary", "Ion", "Lunar", "Solar", "Crystal", "Gravity", "Pulse", "Rift",
  "Aurora", "Blade", "Vector", "Turbo", "Nano", "Mecha", "Zero", "Omega",
];

const CURSOR_NOUN = [
  "Cursor", "Arrow", "Dart", "Shard", "Core", "Spark", "Ember", "Wisp",
  "Ghost", "Falcon", "Viper", "Wolf", "Phoenix", "Samurai", "Dragon", "Blade",
  "Hammer", "Lance", "Orb", "Prism", "Crown", "Saber", "Rogue", "Sentry",
  "Raptor", "Drift", "Bolt", "Serpent", "Halo", "Matrix", "Echo", "Fang",
  "Comet", "Drone", "Rune", "Circuit", "Point", "Star", "Pulse", "Warden",
];

const FRAME_ADJ = [
  "Gilded", "Emerald", "Onyx", "Celestial", "Solar", "Lunar", "Obsidian",
  "Crystal", "Rose", "Violet", "Azure", "Crimson", "Aurora", "Primal",
  "Ethereal", "Sovereign", "Radiant", "Gloom", "Arcane", "Divine",
];

const FRAME_NOUN = [
  "Avatar Frame", "Aura", "Halo", "Crown", "Orbit", "Sigil", "Veil", "Mantle",
  "Aureole", "Corona", "Rim", "Circle", "Band", "Wreath", "Herald", "Glyph",
  "Medallion", "Ring", "Crest", "Circlet",
];

function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const c = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * c).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function pick(rand, pool) {
  return pool[Math.floor(rand() * pool.length)];
}

function makeName(rand, adjs, nouns, used) {
  for (let guard = 0; guard < 60; guard++) {
    const name = `${pick(rand, adjs)} ${pick(rand, nouns)}`;
    const lower = name.toLowerCase();
    if (!used.has(lower)) {
      used.add(lower);
      return name;
    }
  }
  return `${pick(rand, adjs)} ${pick(rand, nouns)} ${used.size}`;
}

/** Lists item PNGs in a directory, keyed by parsed rarity. */
function scan(dir) {
  let files = [];
  try {
    files = readdirSync(dir);
  } catch {
    return [];
  }
  const items = [];
  for (const file of files.sort()) {
    if (!/\.png$/i.test(file)) continue;
    const m = file.match(RARITY_RE);
    if (!m) continue;
    items.push({ file, rarity: m[1].toLowerCase() });
  }
  return items;
}

/* ------------------------------------------------------------------ */
/* PNG geometry: intrinsic size + the transparent center ("hole") that */
/* the avatar shows through. Measured here so the runtime frame        */
/* overlay can size the PNG so the hole hugs any avatar exactly.       */
/* ------------------------------------------------------------------ */

/** Decodes an RGBA PNG and returns a flat RGBA buffer, or null. */
function decodeRGBA(filePath) {
  try {
    const b = readFileSync(filePath);
    let pos = 8;
    let width = 0;
    let height = 0;
    let colorType = 0;
    const idat = [];
    while (pos < b.length) {
      const len = b.readUInt32BE(pos);
      const type = b.toString("ascii", pos + 4, pos + 8);
      const data = b.subarray(pos + 8, pos + 8 + len);
      if (type === "IHDR") {
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        colorType = data[9];
      } else if (type === "IDAT") {
        idat.push(data);
      }
      pos += 12 + len;
    }
    if (width <= 0 || height <= 0) return null;
    if (colorType !== 6 && colorType !== 2 && colorType !== 0 && colorType !== 4) return null;
    const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
    const stride = width * bpp;
    const raw = inflateSync(Buffer.concat(idat));
    const out = Buffer.alloc(height * stride);
    let prev = Buffer.alloc(stride);
    let o = 0;
    for (let y = 0; y < height; y++) {
      const ft = raw[o++] ?? 0;
      for (let x = 0; x < stride; x++) {
        const cur = raw[o] ?? 0;
        const a = x >= bpp ? out[y * stride + x - bpp] : 0;
        const bU = prev[x];
        const c = x >= bpp ? prev[x - bpp] : 0;
        let v = cur;
        switch (ft) {
          case 1: v += a; break;
          case 2: v += bU; break;
          case 3: v += (a + bU) >> 1; break;
          case 4: {
            const p = a + bU - c;
            const pa = Math.abs(p - a);
            const pb = Math.abs(p - bU);
            const pc = Math.abs(p - c);
            v += pa <= pb && pa <= pc ? a : pb <= pc ? bU : c;
            break;
          }
        }
        out[y * stride + x] = v & 0xff;
        o++;
      }
      prev = out.subarray(y * stride, (y + 1) * stride);
    }
    return { width, height, bpp, data: out };
  } catch {
    return null;
  }
}

/**
 * Returns { w, h, holeX, holeY } for an item PNG:
 *  - w/h are the intrinsic pixel size (aspect ratio preserved by the renderer)
 *  - holeX/holeY are the contiguous transparent region around the image center
 *    as fractions of its width/height. The frame overlay scales the PNG so
 *    that rectangle matches the avatar square, keeping the avatar visible.
 */
function pngGeometry(filePath) {
  const img = decodeRGBA(filePath);
  if (!img) return { w: 1, h: 1, ...HOLE_FALLBACK };
  const { width, height, bpp, data } = img;
  if (bpp !== 4) {
    return { w: width, h: height, holeX: 0, holeY: 0 };
  }
  // Phi = alpha considered "transparent" for hole detection.
  const alphaAt = (x, y) => data[(y * width + x) * bpp + 3];
  const alphaAtIdx = (idx) => data[idx * bpp + 3];

  const cx = width >> 1;
  const cy = height >> 1;
  if (alphaAt(cx, cy) > 8) {
    // The image center is opaque (a cursor, or a solid frame) — no hole.
    return { w: width, h: height, holeX: 0, holeY: 0 };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const seen = new Uint8Array(width * height);
  const stack = [cy * width + cx];
  seen[cy * width + cx] = 1;
  while (stack.length) {
    const idx = stack.pop();
    if (alphaAtIdx(idx) > 8) continue;
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x > 0 && !seen[idx - 1]) { seen[idx - 1] = 1; stack.push(idx - 1); }
    if (x < width - 1 && !seen[idx + 1]) { seen[idx + 1] = 1; stack.push(idx + 1); }
    if (y > 0 && !seen[idx - width]) { seen[idx - width] = 1; stack.push(idx - width); }
    if (y < height - 1 && !seen[idx + width]) { seen[idx + width] = 1; stack.push(idx + width); }
  }

  if (maxX < minX || maxY < minY) {
    return { w: width, h: height, ...HOLE_FALLBACK };
  }

  const holeW = (maxX - minX + 1) / width;
  const holeH = (maxY - minY + 1) / height;
  return {
    w: width,
    h: height,
    holeX: Math.min(1, Math.max(0, holeW)),
    holeY: Math.min(1, Math.max(0, holeH)),
  };
}

function buildItems(scanResult, type, namePool, idPrefix, geometry) {
  const used = new Set();
  const items = [];
  for (const { file, rarity } of scanResult) {
    const rand = mulberry32(seedFrom(file));
    const jitter = (rand() - 0.5) * 22;
    const h = type === "cursor" ? 222 : 265;
    const name = makeName(rand, namePool.adjs, namePool.nouns, used);
    const [g0, g1] = RARITY_GLOW[rarity];
    const palette = {
      from: hslToHex(h + jitter, 72, 30 + rand() * 14),
      to: hslToHex(h + jitter, 82, 6 + rand() * 5),
      glow: g0,
    };
    const geo = geometry.get(file) ?? { w: 1, h: 1, ...HOLE_FALLBACK };
    items.push({
      id: `${idPrefix}-${slugify(name)}`,
      name,
      tagline: pick(rand, TAGLINES[rarity]),
      description: DESCRIPTIONS[rarity],
      rarity,
      type,
      image: `/${type === "cursor" ? "cursors" : "profile-frames"}/${file}`,
      palette,
      limited: rarity === "limited",
      file,
      w: geo.w,
      h: geo.h,
      holeX: geo.holeX,
      holeY: geo.holeY,
    });
  }
  return items;
}

function main() {
  const cursors = scan(CURSOR_DIR);
  const frames = scan(FRAME_DIR);

  const geometry = new Map();
  for (const { file } of cursors) {
    geometry.set(file, pngGeometry(join(ROOT, "public", "cursors", file)));
  }
  for (const { file } of frames) {
    geometry.set(file, pngGeometry(join(ROOT, "public", "profile-frames", file)));
  }

  const items = [
    ...buildItems(cursors, "cursor", { adjs: CURSOR_ADJ, nouns: CURSOR_NOUN }, "game", geometry),
    ...buildItems(frames, "frame", { adjs: FRAME_ADJ, nouns: FRAME_NOUN }, "frame", geometry),
  ];

  const body = items
    .map((it) => {
      return `  {
    id: ${JSON.stringify(it.id)},
    name: ${JSON.stringify(it.name)},
    tagline: ${JSON.stringify(it.tagline)},
    description: ${JSON.stringify(it.description)},
    rarity: ${JSON.stringify(it.rarity)},
    type: ${JSON.stringify(it.type)},
    image: ${JSON.stringify(it.image)},
    palette: { from: ${JSON.stringify(it.palette.from)}, to: ${JSON.stringify(it.palette.to)}, glow: ${JSON.stringify(it.palette.glow)} },
    limited: ${it.limited},
    file: ${JSON.stringify(it.file)},
    w: ${it.w},
    h: ${it.h},
    holeX: ${it.holeX},
    holeY: ${it.holeY},
  },`;
    })
    .join("\n");

  const header = `// AUTO-GENERATED by scripts/generate-catalog.mjs — do not edit by hand.
// Re-run via \`npm run predev\` / \`npm run prebuild\` (or \`node scripts/generate-catalog.mjs\`)
// to rebuild from the PNG files in public/cursors and public/profile-frames.

import type { GameRarity } from "@/game/types";

export type ManifestItemType = "cursor" | "frame";

export interface ManifestItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  rarity: GameRarity;
  type: ManifestItemType;
  image: string;
  palette: { from: string; to: string; glow: string };
  limited: boolean;
  file: string;
  /** intrinsic PNG width/height (preserved aspect ratio when rendered) */
  w: number;
  h: number;
  /** transparent center (avatar hole) as fractions of width/height */
  holeX: number;
  holeY: number;
}

export const MANIFEST: ManifestItem[] = [
${body}
];
`;

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, header);
  console.log(
    `manifest written: ${items.length} items (${cursors.length} cursors, ${frames.length} frames) -> ${OUT}`,
  );
}

main();