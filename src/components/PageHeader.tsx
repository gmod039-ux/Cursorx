import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}

/** Consistent page title block used at the top of every feature page. */
export function PageHeader({ icon: Icon, title, description, badge, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl glass-card">
            <Icon className="size-5 text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-100">{title}</h1>
          {badge}
        </div>
        <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2.5">{actions}</div>}
    </div>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

/** Friendly empty state shown when a list or view has no content yet. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong/50 bg-surface/30 px-8 py-16 text-center",
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-2xl glass-card">
        <Icon className="size-6 text-fg-500" />
      </div>
      <span className="text-[13px] font-medium text-fg-300">{title}</span>
      <p className="max-w-sm text-[12px] leading-relaxed text-fg-500">{description}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
