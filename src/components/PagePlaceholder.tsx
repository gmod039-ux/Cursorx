import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface PagePlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  chip?: string;
}

export function PagePlaceholder({ title, description, icon: Icon, chip }: PagePlaceholderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl glass-card">
            <Icon className="size-5 text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-100">{title}</h1>
          {chip && <Badge variant="accent">{chip}</Badge>}
        </div>
        <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">{description}</p>
      </div>

      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border-strong/50 bg-surface/30">
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <span className="text-[13px] font-medium text-fg-400">
            Module not implemented yet
          </span>
          <p className="max-w-sm text-[12px] leading-relaxed text-fg-500">
            This module is wired into the shell and will be built in its dedicated
            implementation step.
          </p>
        </div>
      </div>
    </motion.div>
  );
}