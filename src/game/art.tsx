import type { GameCursor, GameItem, ProfileFrame } from "@/game/types";

/**
 * CursorX Arcade artwork.
 *
 * Every collectible item (cursor or profile frame) is a PNG asset shipped in
 * `public/cursors` / `public/profile-frames` and wired up through the item
 * catalog. The same renderer powers inventory cards, the case-opening
 * roulette and the equipped-cursor HUD, so an item always looks identical
 * everywhere.
 */

function imgStyle(size: number) {
  return { width: size, height: size };
}

/** Generic PNG preview for any game item (cursor or frame). */
export function ItemArt({
  item,
  size = 96,
  className,
}: {
  item: GameItem;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={item.image}
      alt={item.name}
      draggable={false}
      className={className}
      style={imgStyle(size)}
    />
  );
}

/** PNG preview for a cursor item. */
export function GameCursorArt({
  cursor,
  size = 96,
  className,
}: {
  cursor: GameCursor;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={cursor.image}
      alt={cursor.name}
      draggable={false}
      className={className}
      style={imgStyle(size)}
    />
  );
}

/** PNG preview for a profile frame item. */
export function ProfileFrameArt({
  frame,
  size = 96,
  className,
}: {
  frame: ProfileFrame;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={frame.image}
      alt={frame.name}
      draggable={false}
      className={className}
      style={imgStyle(size)}
    />
  );
}