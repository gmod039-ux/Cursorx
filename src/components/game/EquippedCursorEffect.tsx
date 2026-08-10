import { useEffect } from "react";
import { useGameStore } from "@/store/game";
import { getCursor } from "@/game/catalog";

/** Rendered size of the OS cursor, in CSS pixels. */
const CURSOR_SIZE = 32;
/** Click hotspot (pointer tip) as an offset from the top-left of the tile. */
const HOTSPOT_X = 6;
const HOTSPOT_Y = 6;

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Downscales a cursor PNG to a small data-URL for use as a native OS cursor. */
async function cursorDataUrl(image: string): Promise<string | null> {
  try {
    const img = await load(image);
    const canvas = document.createElement("canvas");
    canvas.width = CURSOR_SIZE;
    canvas.height = CURSOR_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

let applyId = 0;

/**
 * Makes the equipped game cursor the app's live OS cursor — the moment you
 * equip "Cyber Dragon", your actual mouse pointer becomes it. Falls back to
 * the system cursor when nothing is equipped or the URL is unsupported.
 */
export function EquippedCursorEffect() {
  const equipped = useGameStore((s) => s.equippedCursor);

  useEffect(() => {
    let cancelled = false;
    const id = ++applyId;
    const root = document.documentElement;

    if (!equipped) {
      root.style.cursor = "";
      return;
    }
    const cursor = getCursor(equipped);
    if (!cursor) {
      root.style.cursor = "";
      return;
    }

    void cursorDataUrl(cursor.image).then((url) => {
      if (cancelled || id !== applyId || !url) {
        if (!url) root.style.cursor = "";
        return;
      }
      root.style.cursor = `url("${url}") ${HOTSPOT_X} ${HOTSPOT_Y}, auto`;
    });

    return () => {
      cancelled = true;
      if (id === applyId) root.style.cursor = "";
    };
  }, [equipped]);

  return null;
}