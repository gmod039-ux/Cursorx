import { cn } from "@/lib/utils";
import logoUrl from "@/assets/cursorx-logo.png";

/**
 * CursorX brand mark — the app logo rendered inside the rounded
 * accent container. The image fills the container so size,
 * positioning and corner radius match the previous mark.
 */
export function CursorXLogo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex size-9 items-center justify-center overflow-hidden rounded-[11px] accent-gradient shadow-lg shadow-accent-600/30",
        className,
      )}
    >
      <img
        src={logoUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="size-full object-cover"
      />
    </div>
  );
}