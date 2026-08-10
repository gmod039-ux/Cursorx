import { useEffect, useRef } from "react";
import { useGameStore } from "@/store/game";
import { syncGameCursor } from "@/lib/applyGameCursor";

/**
 * Reconciles the system-wide OS cursor with the equipped game cursor.
 *
 * The real cursor is applied through the existing CursorX Originals —
 * Tauri — platform pipeline (`install_original_pack` → `apply_pack`), so it
 * shows outside the window on Windows (registry + `SystemParametersInfoW`) and
 * macOS (native overlay). This component only covers the app-boot case: when a
 * cursor was equipped in a previous session it is re-applied here. Equip,
 * unequip and account switches are triggered by the game store itself. It
 * never touches `document.documentElement.style.cursor` — the native/system
 * cursor is the single source of truth.
 */
export function EquippedCursorEffect() {
  const equipped = useGameStore((s) => s.equippedCursor);
  const reconciled = useRef(false);

  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;
    if (!equipped) return;
    void syncGameCursor(equipped);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equipped]);

  return null;
}