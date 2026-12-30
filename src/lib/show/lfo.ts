import type { LfoShape, MidiLfo, MidiMsg } from "./types";

/** How often a running LFO sends a new value – fast enough to sound smooth, slow enough for every MIDI interface. */
export const LFO_HZ = 40;
export const LFO_SHAPES: { shape: LfoShape; label: string }[] = [
  { shape: "sine", label: "Sine" },
  { shape: "triangle", label: "Triangle" },
  { shape: "sawUp", label: "Saw up" },
  { shape: "sawDown", label: "Saw down" },
  { shape: "square", label: "Square" },
  { shape: "random", label: "Random (sample & hold)" },
];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const defaultLfo = (): MidiLfo => ({ shape: "sine", min: 0, max: 127, period: 2, duration: 0 });
/** The message's LFO with every value inside what MIDI and the timer can do. */
export function lfoOf(m: Pick<MidiMsg, "lfo">): MidiLfo {
  const l = { ...defaultLfo(), ...m.lfo };
  const out: MidiLfo = {
    shape: LFO_SHAPES.some((s) => s.shape === l.shape) ? l.shape : "sine",
    min: Math.round(clamp(l.min, 0, 127)),
    max: Math.round(clamp(l.max, 0, 127)),
    period: clamp(l.period, 0.05, 3600),
    duration: clamp(l.duration, 0, 86400),
  };
  if (typeof l.endValue === "number" && Number.isFinite(l.endValue)) out.endValue = Math.round(clamp(l.endValue, 0, 127));
  return out;
}
/** Same "random" step for the same cycle on every PC, so a backup console would send what the master sends. */
const hold = (n: number) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
/** CC value (0-127) `t` seconds after the start. Sine, triangle and saw up start at `min`; `min` above `max` turns the shape upside down. */
export function lfoValue(l: MidiLfo, t: number): number {
  const cycles = Math.max(0, t) / l.period;
  const p = cycles - Math.floor(cycles);
  const x = l.shape === "sine" ? (1 - Math.cos(2 * Math.PI * p)) / 2
    : l.shape === "triangle" ? (p < 0.5 ? 2 * p : 2 - 2 * p)
    : l.shape === "sawUp" ? p
    : l.shape === "sawDown" ? 1 - p
    : l.shape === "square" ? (p < 0.5 ? 1 : 0)
    : hold(Math.floor(cycles));
  return Math.round(clamp(l.min + x * (l.max - l.min), 0, 127));
}
