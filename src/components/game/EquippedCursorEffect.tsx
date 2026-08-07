import { useEffect } from "react";
import { useGameStore } from "@/store/game";
import { getCursor } from "@/game/catalog";
import { renderGameCursor } from "@/game/art";

/**
 * Makes the equipped game cursor the app's live OS cursor — the moment you
 * equip "Cyber Dragon", your actual mouse pointer becomes it. Falls back to
 * the system cursor when nothing is equipped or the URL is unsupported.
 */
export function EquippedCursorEffect() {
  const equipped = useGameStore((s) => s.equipped);

  useEffect(() => {
    const root = document.documentElement;
    if (!equipped) {
      root.style.cursor = "";
      return;
    }
    const cursor = getCursor(equipped);
    const svg = renderGameCursor(cursor, 32, `equipped-${cursor.id}`);
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    root.style.cursor = `url("${url}") 4 3, auto`;
  }, [equipped]);

  return null;
}
