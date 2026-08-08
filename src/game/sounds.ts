/**
 * Procedural sound effects for the Arcade — synthesized with the Web Audio
 * API so no audio assets are needed. All sounds are short and subtle.
 */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Unlock the AudioContext on the first user gesture. */
export function unlockAudio(): void {
  const a = audio();
  if (a && a.state === "suspended") void a.resume();
}

function tone(opts: {
  freq: number;
  endFreq?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.freq, t0);
  if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.endFreq), t0 + opts.dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.08, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + opts.dur + 0.02);
}

function noise(opts: { dur: number; gain?: number; delay?: number; lowpass?: number }) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const buffer = a.createBuffer(1, a.sampleRate * opts.dur, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.05, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
  let node: AudioNode = src;
  if (opts.lowpass) {
    const filter = a.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = opts.lowpass;
    node.connect(filter);
    filter.connect(g);
  } else {
    node.connect(g);
  }
  g.connect(a.destination);
  src.start(t0);
  src.stop(t0 + opts.dur + 0.02);
}

export const sfx = {
  /** satisfying coin tap — bright pop with a noise transient */
  click() {
    tone({ freq: 660, endFreq: 1560, dur: 0.09, type: "triangle", gain: 0.09 });
    tone({ freq: 1320, endFreq: 1760, dur: 0.06, type: "sine", gain: 0.05, delay: 0.02 });
    noise({ dur: 0.03, gain: 0.04, lowpass: 8000 });
  },
  /** rising blip on combo milestone */
  combo() {
    tone({ freq: 660, endFreq: 990, dur: 0.09, type: "sine", gain: 0.07 });
    tone({ freq: 990, endFreq: 1485, dur: 0.12, type: "sine", gain: 0.06, delay: 0.06 });
    tone({ freq: 1485, endFreq: 1980, dur: 0.16, type: "sine", gain: 0.05, delay: 0.12 });
  },
  /** buy an upgrade */
  buy() {
    tone({ freq: 520, dur: 0.08, type: "triangle", gain: 0.07 });
    tone({ freq: 780, dur: 0.12, type: "triangle", gain: 0.06, delay: 0.07 });
  },
  /** case open whoosh */
  open() {
    noise({ dur: 0.45, gain: 0.08, lowpass: 1200 });
  },
  /** roulette tick per card pass — pitch/volume scale with spin energy */
  tick(energy = 1) {
    const e = Math.min(Math.max(energy, 0), 1);
    tone({ freq: 980 + 420 * e + Math.random() * 60, endFreq: 760, dur: 0.03, type: "square", gain: 0.02 + 0.014 * e });
  },
  /** landing *thunk* */
  land() {
    tone({ freq: 160, endFreq: 90, dur: 0.14, type: "sine", gain: 0.13 });
    noise({ dur: 0.08, gain: 0.05, lowpass: 900 });
  },
  /** reveal — common/rare/epic */
  reveal(rarity: string) {
    const base = rarity === "epic" ? 523 : rarity === "rare" ? 392 : 330;
    tone({ freq: base, dur: 0.14, type: "triangle", gain: 0.07 });
    tone({ freq: base * 1.25, dur: 0.18, type: "triangle", gain: 0.06, delay: 0.09 });
    tone({ freq: base * 1.5, dur: 0.24, type: "triangle", gain: 0.05, delay: 0.18 });
  },
  /** bright victory chime for non-premium wins (slightly delayed to follow the reveal) */
  victory() {
    const seq = [523, 659, 784, 1047];
    seq.forEach((f, i) => tone({ freq: f, dur: 0.16, type: "triangle", gain: 0.07, delay: 0.24 + i * 0.07 }));
    tone({ freq: 1047, endFreq: 1568, dur: 0.42, type: "sine", gain: 0.05, delay: 0.52 });
  },
  /** legendary fanfare */
  legendary() {
    const seq = [523, 659, 784, 1047];
    seq.forEach((f, i) => tone({ freq: f, dur: 0.22, type: "triangle", gain: 0.08, delay: i * 0.09 }));
    noise({ dur: 0.8, gain: 0.04, lowpass: 6000, delay: 0.28 });
  },
  /** limited mega-fanfare */
  limited() {
    const seq = [523, 659, 784, 1047, 784, 1047, 1319];
    seq.forEach((f, i) =>
      tone({ freq: f, dur: i === seq.length - 1 ? 0.6 : 0.16, type: "triangle", gain: 0.09, delay: i * 0.1 }),
    );
    tone({ freq: 65, dur: 0.9, type: "sine", gain: 0.14, delay: 0.1 });
    noise({ dur: 1.0, gain: 0.05, lowpass: 8000, delay: 0.3 });
  },
  /** equip cursor */
  equip() {
    tone({ freq: 660, endFreq: 880, dur: 0.1, type: "sine", gain: 0.06 });
    tone({ freq: 990, dur: 0.16, type: "sine", gain: 0.05, delay: 0.08 });
  },
  /** claim daily reward */
  reward() {
    const seq = [392, 494, 587, 784];
    seq.forEach((f, i) => tone({ freq: f, dur: 0.14, type: "triangle", gain: 0.07, delay: i * 0.07 }));
  },
  /** deny */
  deny() {
    tone({ freq: 220, endFreq: 160, dur: 0.14, type: "sawtooth", gain: 0.05 });
  },
};
