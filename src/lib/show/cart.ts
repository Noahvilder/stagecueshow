import type { CartPad } from "./types";

export const PAD_COLORS = ["#e5484d", "#f76b15", "#ffc53d", "#46a758", "#0090ff", "#8e4ec6", "#d6409f", "#8b8d98"];

/** Pad bound to a pressed key (case-insensitive, single character keys). */
export function padForKey(pads: CartPad[], key: string, numbers = false): CartPad | undefined {
  const k = key.toLowerCase();
  if (k.length !== 1) return undefined;
  const bound = pads.find((p) => p.key?.toLowerCase() === k);
  if (bound) return bound;
  // Number keys 1-9 and 0 fire pads 1-10 by position when no pad claims that key.
  const n = numbers ? "1234567890".indexOf(k) : -1;
  return n >= 0 ? pads[n] : undefined;
}

/** Key shown on a pad: its own key, or the position number it answers to. */
export function padKeyLabel(pads: CartPad[], index: number, numbers = false): string | undefined {
  const own = pads[index]?.key;
  if (own || !numbers) return own;
  const k = index < 10 ? "1234567890"[index] : undefined;
  return k && !pads.some((p) => p.key?.toLowerCase() === k) ? k : undefined;
}

/** Keys already taken by another pad. */
export function keyTaken(pads: CartPad[], key: string, exceptId: string): boolean {
  const k = key.toLowerCase();
  return !!k && pads.some((p) => p.id !== exceptId && p.key?.toLowerCase() === k);
}
