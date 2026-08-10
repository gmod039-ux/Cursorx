/**
 * System-wide application of equipped Arcade game cursors.
 *
 * Arcade cursors ship as PNG artwork. To make an equipped cursor work exactly
 * like a CursorX Originals pack — system-wide on Windows (registry +
 * SPI_SETCURSORS) and macOS (native overlay) — it is converted to a `.cur`
 * payload here on the client, then routed through the EXISTING backend
 * pipeline: `install_original_pack` → `apply_pack`. No second native cursor
 * implementation exists; the platform providers are reused unchanged.
 */

import { pngToCurBytes } from "@/lib/cur";
import { getCursor } from "@/game/catalog";
import type { GameRarity } from "@/game/types";
import { applyPack, installOriginalPack, restoreDefaults } from "@/lib/bridge";
import type { OriginalMeta, Rarity } from "@/lib/types";

/** `.cur` canvas size — matches what CursorX Originals encode at. */
const CUR_SIZE = 64;

/** The single slot a game cursor maps to (the default arrow / normal select). */
const ARROW_SLOT = "arrow";

/** Deterministic slug per game cursor id, so switching never spawns a new
 *  pack for an already-installed cursor (install is idempotent by slug). */
export function gameCursorSlug(id: string): string {
  return `arcade-${id}`;
}

/** Maps a game rarity (which includes "limited") to the type the backend
 *  accepts for CursorX Originals metadata. */
function toPackRarity(rarity: GameRarity): Rarity {
  return rarity === "limited" ? "legendary" : rarity;
}

/** Builds the `OriginalMeta` used to install this cursor as an originals-style
 *  pack through the existing command. */
function toOriginalMeta(cursor: {
  id: string;
  name: string;
  description: string;
  rarity: GameRarity;
}): OriginalMeta {
  return {
    slug: gameCursorSlug(cursor.id),
    name: cursor.name,
    version: "1.0.0",
    description: cursor.description,
    category: "arcade",
    rarity: toPackRarity(cursor.rarity),
    art: cursor.id,
  };
}

/** Monotonic token so the most recent equip/unequip always wins: any install
 *  or apply started for a stale request is aborted before it reaches the
 *  native layer, preventing out-of-order system cursor changes. */
let syncToken = 0;

/** Slug of the game cursor this module last applied successfully. Restoring
 *  defaults is only meaningful as a transition out of a game cursor — a bare
 *  hydrate with nothing equipped must not clobber an Originals/imported pack
 *  the user applied separately. */
let appliedGameSlug: string | null = null;

function logFailure(action: string, detail: string): void {
  console.warn(`[cursorx] arcade cursor: ${action} failed — ${detail}`);
}

/**
 * Applies `cursorId` as the real system cursor (or restores the OS defaults
 * when `cursorId` is null). Fire-and-forget safe: the caller never awaits it.
 */
export async function syncGameCursor(cursorId: string | null): Promise<void> {
  const token = ++syncToken;

  if (!cursorId) {
    if (appliedGameSlug !== null) {
      appliedGameSlug = null;
      const res = await restoreDefaults();
      if (!res.ok) logFailure("restore defaults", res.error.message);
    }
    return;
  }

  const cursor = getCursor(cursorId);
  if (!cursor) {
    if (appliedGameSlug !== null) {
      appliedGameSlug = null;
      const res = await restoreDefaults();
      if (!res.ok) logFailure("restore defaults", res.error.message);
    }
    return;
  }

  try {
    const { bytes } = await pngToCurBytes(cursor.image, CUR_SIZE);
    if (token !== syncToken) return;

    const install = await installOriginalPack(toOriginalMeta(cursor), {
      [ARROW_SLOT]: bytes,
    });
    if (!install.ok) {
      logFailure("install", install.error.message);
      return;
    }
    if (token !== syncToken) return;

    const apply = await applyPack(install.data.pack.id);
    if (!apply.ok) {
      logFailure("apply", apply.error.message);
      return;
    }
    appliedGameSlug = gameCursorSlug(cursor.id);
  } catch (error) {
    logFailure("prepare", error instanceof Error ? error.message : String(error));
  }
}