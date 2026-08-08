/**
 * CursorX rank system.
 *
 * Eight ranks driven purely by playtime (total wall-clock seconds CursorX has
 * actually been running for the active profile). Requirements and visuals are
 * fully data-driven so they can be retuned without touching any page code —
 * see `RANKS` below.
 */

export type RankId =
  | "rookie"
  | "starter"
  | "explorer"
  | "specialist"
  | "veteran"
  | "elite"
  | "master"
  | "legend";

export interface RankDef {
  id: RankId;
  /** display name */
  name: string;
  /** short flavour text shown on the badge / tooltip */
  tagline: string;
  /** playtime (seconds) required to reach this rank */
  playtimeSeconds: number;
  /** 1..8 ascending order */
  tier: number;
  /** lucide icon key, resolved by the UI */
  icon: string;
  /** badge gradient + glow + ring so every rank looks distinct */
  colors: {
    from: string;
    to: string;
    glow: string;
    /** badge ring color */
    ring: string;
    /** text accent used next to the badge */
    accent: string;
  };
}

/** 1 hour / 5h / 15h / 40h / 100h / 250h / 500h */
const HOUR = 60 * 60;

export const RANKS: RankDef[] = [
  {
    id: "rookie",
    name: "Rookie",
    tagline: "Every legend starts somewhere",
    playtimeSeconds: 0,
    tier: 1,
    icon: "Sprout",
    colors: {
      from: "#6b7280",
      to: "#374151",
      glow: "rgba(156, 163, 175, 0.55)",
      ring: "rgba(156, 163, 175, 0.5)",
      accent: "#cbd5e1",
    },
  },
  {
    id: "starter",
    name: "Starter",
    tagline: "Getting comfortable with the basics",
    playtimeSeconds: 1 * HOUR,
    tier: 2,
    icon: "Rocket",
    colors: {
      from: "#38bdf8",
      to: "#1d4ed8",
      glow: "rgba(56, 189, 248, 0.6)",
      ring: "rgba(56, 189, 248, 0.55)",
      accent: "#7dd3fc",
    },
  },
  {
    id: "explorer",
    name: "Explorer",
    tagline: "Mapping new territory in the arcade",
    playtimeSeconds: 5 * HOUR,
    tier: 3,
    icon: "Compass",
    colors: {
      from: "#34d399",
      to: "#047857",
      glow: "rgba(52, 211, 153, 0.6)",
      ring: "rgba(52, 211, 153, 0.55)",
      accent: "#6ee7b7",
    },
  },
  {
    id: "specialist",
    name: "Specialist",
    tagline: "Deep focus — a true operator",
    playtimeSeconds: 15 * HOUR,
    tier: 4,
    icon: "Crosshair",
    colors: {
      from: "#f59e0b",
      to: "#b45309",
      glow: "rgba(245, 158, 11, 0.6)",
      ring: "rgba(245, 158, 11, 0.55)",
      accent: "#fcd34d",
    },
  },
  {
    id: "veteran",
    name: "Veteran",
    tagline: "Seasoned by hours of honest work",
    playtimeSeconds: 40 * HOUR,
    tier: 5,
    icon: "Shield",
    colors: {
      from: "#f43f5e",
      to: "#9f1239",
      glow: "rgba(244, 63, 94, 0.6)",
      ring: "rgba(244, 63, 94, 0.55)",
      accent: "#fda4af",
    },
  },
  {
    id: "elite",
    name: "Elite",
    tagline: "Top tier — few reach this height",
    playtimeSeconds: 100 * HOUR,
    tier: 6,
    icon: "Zap",
    colors: {
      from: "#a855f7",
      to: "#6d28d9",
      glow: "rgba(168, 85, 247, 0.65)",
      ring: "rgba(168, 85, 247, 0.6)",
      accent: "#d8b4fe",
    },
  },
  {
    id: "master",
    name: "Master",
    tagline: "Complete command of CursorX",
    playtimeSeconds: 250 * HOUR,
    tier: 7,
    icon: "Crown",
    colors: {
      from: "#facc15",
      to: "#a16207",
      glow: "rgba(250, 204, 21, 0.7)",
      ring: "rgba(250, 204, 21, 0.65)",
      accent: "#fde047",
    },
  },
  {
    id: "legend",
    name: "Legend",
    tagline: "A myth in the making — the highest honor",
    playtimeSeconds: 500 * HOUR,
    tier: 8,
    icon: "Trophy",
    colors: {
      from: "#22d3ee",
      to: "#e879f9",
      glow: "rgba(232, 121, 249, 0.8)",
      ring: "rgba(232, 121, 249, 0.7)",
      accent: "#f0abfc",
    },
  },
];

/** Returns the highest rank unlocked for the given playtime (seconds). */
export function rankForPlaytime(playtimeSeconds: number): RankDef {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (playtimeSeconds >= rank.playtimeSeconds) current = rank;
  }
  return current;
}

/** The next rank to earn, or `null` when already at the top. */
export function nextRankForPlaytime(
  playtimeSeconds: number,
): { rank: RankDef; requiredSeconds: number; progress: number } | null {
  const current = rankForPlaytime(playtimeSeconds);
  const next = RANKS[current.tier];
  if (!next) return null;
  const base = current.playtimeSeconds;
  const span = next.playtimeSeconds - base;
  const progress = span <= 0 ? 1 : Math.min(1, (playtimeSeconds - base) / span);
  return { rank: next, requiredSeconds: next.playtimeSeconds, progress };
}

/** Formats a playtime in seconds as a compact "Xh Ym" label. */
export function formatPlaytime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h >= 1 && m >= 1) return `${h}h ${m}m`;
  if (h >= 1) return `${h}h`;
  if (m >= 1) return `${m}m`;
  return `${seconds}s`;
}

/** Formats a playtime threshold for progress copy ("5h" / "12h 30m"). */
export function formatPlaytimeLong(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h >= 1 && m >= 1) return `${h}h ${m}m`;
  if (h >= 1) return `${h}h`;
  if (m >= 1) return `${m}m`;
  return `${seconds}s`;
}
