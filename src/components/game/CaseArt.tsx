import { useId } from "react";
import { motion } from "framer-motion";
import type { CaseDef } from "@/game/types";

/**
 * Stylized case crate artwork — a glowing industrial box with a keyhole,
 * rendered from the case's palette.
 */
export function CaseArt({
  def,
  size = 120,
  className,
  floating = false,
}: {
  def: CaseDef;
  size?: number;
  className?: string;
  floating?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { from, to, glow } = def.palette;

  return (
    <motion.div
      animate={floating ? { y: [0, -8, 0] } : undefined}
      transition={floating ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" } : undefined}
      className={className}
      style={{ width: size, height: size * 0.72 }}
      aria-hidden
    >
      <svg viewBox="0 0 120 86" width={size} height={size * 0.72}>
        <defs>
          <linearGradient id={`${uid}-crate`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
          <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
          <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        {/* glow */}
        <g filter={`url(#${uid}-glow)`} opacity="0.6">
          <rect x="26" y="24" width="68" height="50" rx="8" fill={glow} />
        </g>

        {/* body */}
        <rect x="26" y="22" width="68" height="52" rx="8" fill={`url(#${uid}-crate)`} />
        <rect x="20" y="12" width="80" height="14" rx="6" fill={`url(#${uid}-lid)`} />

        {/* panel lines */}
        <rect x="34" y="34" width="52" height="28" rx="4" fill="rgba(0,0,0,0.28)" />
        <line x1="26" y1="18" x2="94" y2="18" stroke={glow} strokeWidth="1.2" opacity="0.8" />
        <line x1="26" y1="22" x2="94" y2="22" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />

        {/* keyhole */}
        <circle cx="60" cy="42" r="7" fill="#0b0c11" stroke={glow} strokeWidth="1.6" />
        <rect x="58.2" y="45" width="3.6" height="8" rx="1.8" fill="#0b0c11" stroke={glow} strokeWidth="1.2" />
        <circle cx="60" cy="41" r="2.4" fill={glow} />

        {/* corner rivets */}
        {[
          [30, 26],
          [90, 26],
          [30, 70],
          [90, 70],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2" fill={glow} opacity="0.9" />
        ))}
      </svg>
    </motion.div>
  );
}
