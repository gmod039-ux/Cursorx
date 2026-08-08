import { useEffect, useRef } from "react";

const COLORS = [
  "#e879f9",
  "#f472b6",
  "#fbbf24",
  "#34d399",
  "#22d3ee",
  "#a78bfa",
  "#f87171",
  "#f97316",
];

/**
 * Full-screen canvas confetti shower. One-shot: spawns pieces from the top,
 * falls with gravity + sway, then self-cleans.
 */
export function Confetti({
  count = 120,
  duration = 2600,
}: {
  count?: number;
  duration?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.scale(dpr, dpr);

    const parts = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: -24 - Math.random() * h * 0.5,
      w: 6 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      vy: 2.5 + Math.random() * 3.5,
      vx: (Math.random() - 0.5) * 1.6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.22,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.02 + Math.random() * 0.03,
    }));

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = (now - start) / duration;
      ctx.clearRect(0, 0, w, h);
      if (t >= 1) {
        canvas.remove();
        return;
      }
      for (const p of parts) {
        p.vy += 0.02;
        p.sway += p.swaySpeed;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.sway) * 0.9;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.5);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, duration]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[85]"
      aria-hidden
    />
  );
}
