import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "h-9 w-full rounded-lg border border-border-strong bg-bg-800/70 px-3 text-[13px] text-fg-100 placeholder:text-fg-500 transition-all duration-150",
        "focus:border-accent-500/70 focus:bg-bg-800 focus:outline-none focus:ring-2 focus:ring-accent-500/25",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
