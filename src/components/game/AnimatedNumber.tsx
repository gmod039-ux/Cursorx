import { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";

/**
 * Renders a number that eases toward its latest value with a subtle
 * scale "pop" on change — the arcade HUD feel.
 */
export function AnimatedNumber({
  value,
  className,
  format,
}: {
  value: number;
  className?: string;
  format?: (v: number) => string;
}) {
  const [display, setDisplay] = useState(value);
  const [pop, setPop] = useState(0);
  const prev = useRef(value);

  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    const changed = prev.current !== value;
    prev.current = value;
    if (changed) {
      setPop((p) => p + 1);
      const t = window.setTimeout(() => setPop((p) => p + 1), 240);
      return () => {
        controls.stop();
        window.clearTimeout(t);
      };
    }
    return () => controls.stop();
  }, [value]);

  const label = format ? format(display) : display.toLocaleString("en-US");

  return (
    <span
      key={pop}
      className={`game-number-pop inline-block tabular-nums ${className ?? ""}`}
    >
      {label}
    </span>
  );
}
