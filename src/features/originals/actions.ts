import { svgToCurBytes } from "@/lib/cur";
import { renderArt } from "@/features/originals/art";
import type { OriginalPackDef } from "@/features/originals/catalog";
import type { OriginalMeta } from "@/lib/types";

/**
 * Shared logic for installing a CursorX Originals pack: rasterizes each slot
 * variant to a real `.cur` payload the backend can install.
 */

const CUR_SIZE = 64;
const HOTSPOT = { x: 7, y: 5 };

export async function generateCurFiles(
  def: OriginalPackDef,
): Promise<Record<string, number[]>> {
  const files: Record<string, number[]> = {};
  for (const slot of def.slots) {
    files[slot] = await svgToCurBytes(
      renderArt(def.art, slot, CUR_SIZE, def.id),
      CUR_SIZE,
      HOTSPOT,
    );
  }
  return files;
}

export function toOriginalMeta(def: OriginalPackDef): OriginalMeta {
  return {
    slug: def.id,
    name: def.name,
    version: "1.0.0",
    description: def.description,
    category: def.category,
    rarity: def.rarity,
    art: def.art,
  };
}
