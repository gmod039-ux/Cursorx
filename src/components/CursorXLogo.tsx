import { cn } from "@/lib/utils";

/**
 * CursorX brand mark — a rounded cursor pointer with an "X" facet,
 * rendered with the indigo→violet→cyan accent gradient.
 */
export function CursorXLogo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex size-9 items-center justify-center overflow-hidden rounded-[11px] accent-gradient shadow-lg shadow-accent-600/30",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-[18px] text-white"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 3l7.07 16.97l2.51-7.39l7.39-2.51L3 3z" fill="currentColor" />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-white/10" />
    </div>
  );
}