import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {}

/** Styled native select with a custom chevron. */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => (
    <div className="relative inline-flex">
      <select
        ref={ref}
        className={cn(
          "h-9 cursor-pointer appearance-none rounded-lg border border-border-strong bg-bg-800/70 pl-3 pr-8 text-[13px] text-fg-100 transition-all duration-150",
          "focus:border-accent-500/70 focus:outline-none focus:ring-2 focus:ring-accent-500/25",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-500" />
    </div>
  ),
);
Select.displayName = "Select";

export { Select };
