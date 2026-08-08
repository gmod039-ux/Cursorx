import {
  Sprout,
  Rocket,
  Compass,
  Crosshair,
  Shield,
  Zap,
  Crown,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { RankDef } from "@/game/ranks";
import { cn } from "@/lib/utils";

const RANK_ICONS: Record<string, LucideIcon> = {
  Sprout,
  Rocket,
  Compass,
  Crosshair,
  Shield,
  Zap,
  Crown,
  Trophy,
};

/**
 * The colorful rank emblem. Fully driven by the data-defined rank palette so
 * every tier looks distinct without hardcoded styling here.
 */
export function RankBadge({
  rank,
  size = "md",
  className,
}: {
  rank: RankDef;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = RANK_ICONS[rank.icon] ?? Sprout;
  const sizes = {
    sm: "size-8",
    md: "size-11",
    lg: "size-16",
  };
  const iconSizes = {
    sm: "size-4",
    md: "size-5",
    lg: "size-8",
  };
  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-xl",
        sizes[size],
        className,
      )}
      style={{
        background: `linear-gradient(135deg, ${rank.colors.from}, ${rank.colors.to})`,
        boxShadow: `0 0 16px ${rank.colors.glow}`,
      }}
    >
      <Icon className={cn("text-white drop-shadow-sm", iconSizes[size])} />
      <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/25" />
    </div>
  );
}
