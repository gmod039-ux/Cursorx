import { useEffect } from "react";
import { useNavigationStore, NAV_ITEMS, type ViewId } from "@/store/navigation";

/**
 * Global keyboard shortcuts:
 * - Cmd/Ctrl+1…8  → jump to the nav item at that position
 * - Cmd/Ctrl+,    → open Settings
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      if (event.key === ",") {
        event.preventDefault();
        useNavigationStore.getState().setView("settings");
        return;
      }

      const index = Number(event.key) - 1;
      if (index >= 0 && index < NAV_ITEMS.length) {
        event.preventDefault();
        useNavigationStore.getState().setView(NAV_ITEMS[index].id as ViewId);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
