import * as React from "react";
import { cn } from "@/lib/utils";

/** Small keyboard keycap used to surface shortcuts in the UI. */
export function Kbd({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-border-strong bg-surface px-1 font-mono text-[10px] font-medium text-fg-400 shadow-[0_1px_0_rgba(0,0,0,0.25)_inset]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
