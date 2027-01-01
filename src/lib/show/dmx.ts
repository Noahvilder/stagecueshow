/** DMX output: Art-Net / sACN encoding, up to 10 universes of 512 channels with timed fades, quick "1-4 @ 80" input. */
import type { DmxCue, DmxSettings } from "./types";
import { tn } from "@/lib/show/appI18n";

export const DMX_DEFAULTS: DmxSettings = { protocol: "artnet", host: "2.255.255.255", universe: 1, hz: 40 };
export const DMX_MAX_UNIVERSES = 10;
export const DMX_CHANNELS = DMX_MAX_UNIVERSES * 512;

/** Number of universes in use (1-10); shows saved before multi-universe support have one. */
export const universeCount = (s: Partial<DmxSettings> | undefined) => Math.max(1, Math.min(DMX_MAX_UNIVERSES, Math.floor(Number(s?.universes) || 1)));
/** Shared active-address rule for output and preflight. */
export const activeDmxAddress = (address: number, settings: Partial<DmxSettings> | undefined) => Number.isInteger(address) && address >= 1 && address <= universeCount(settings) * 512;
/** Absolute address of channel 1-512 in universe index 1-10. */
export const dmxAddr = (u: number, ch: number) => (u - 1) * 512 + ch;
/** Universe index (1-10) and channel (1-512) of an absolute address. */
export const dmxSplit = (addr: number) => ({ u: Math.floor((addr - 1) / 512) + 1, ch: ((addr - 1) % 512) + 1 });
/** "5" in universe 1, "2/5" in the others. */
export const dmxLabel = (addr: number) => { const { u, ch } = dmxSplit(addr); return u === 1 ? String(ch) : `${u}/${ch}`; };

/** Art-Net ArtDmx packet (universe is 1-based in the UI, 0-based on the wire). */
export function encodeArtNet(levels: Uint8Array, universe: number, seq = 0): Uint8Array {
  const u = Math.max(0, universe - 1);
  const head = [..."Art-Net"].map((c) => c.charCodeAt(0));
  const p = new Uint8Array(18 + 512);
  p.set(head, 0); p[7] = 0;
  p[8] = 0x00; p[9] = 0x50; // OpDmx little-endian
  p[10] = 0; p[11] = 14; // protocol version
  p[12] = seq & 0xff; p[13] = 0;
  p[14] = u & 0xff; p[15] = (u >> 8) & 0x7f;
  p[16] = 0x02; p[17] = 0x00; // length 512 big-endian
  p.set(levels.subarray(0, 512), 18);
  return p;
}

/** sACN (E1.31) data packet. */
export function encodeSacn(levels: Uint8Array, universe: number, seq = 0, cid = new Uint8Array(16).fill(0x5c)): Uint8Array {
  const p = new Uint8Array(638);
  const dv = new DataView(p.buffer);
  dv.setUint16(0, 0x0010); dv.setUint16(2, 0);
  p.set([0x41, 0x53, 0x43, 0x2d, 0x45, 0x31, 0x2e, 0x31, 0x37, 0, 0, 0], 4);
  dv.setUint16(16, 0x7000 | (638 - 16)); dv.setUint32(18, 0x00000004); p.set(cid, 22);
  dv.setUint16(38, 0x7000 | (638 - 38)); dv.setUint32(40, 0x00000002);
  p.set(new TextEncoder().encode("StageCueShow").subarray(0, 63), 44);
  p[108] = 100; dv.setUint16(109, 0); p[111] = seq & 0xff; p[112] = 0; dv.setUint16(113, universe);
  dv.setUint16(115, 0x7000 | (638 - 115)); p[117] = 0x02; p[118] = 0xa1; dv.setUint16(119, 0); dv.setUint16(121, 1); dv.setUint16(123, 513);
  p[125] = 0; p.set(levels.subarray(0, 512), 126);
  return p;
}

/** sACN multicast group for a universe. */
export const sacnHost = (universe: number) => `239.255.${(universe >> 8) & 0xff}.${universe & 0xff}`;

/** "1-4 @ 80" (percent), "10 @ 255" with "dmx" or ":" for raw, "1+3 @ 50", "clear". Returns ch → 0-255, or null when invalid. */
export function parseQuick(input: string): Map<number, number> | "clear" | null {
  const s = input.trim().toLowerCase();
  if (s === "clear" || s === "blackout" || s === "bo") return "clear";
  const m = s.match(/^([\d\s,+\-thru]+)\s*@\s*(full|ff|\d+(?:\.\d+)?)\s*(dmx|raw)?$/);
  if (!m) return null;
  const raw = !!m[3];
  const val = m[2] === "full" || m[2] === "ff" ? 255 : raw ? Math.round(Number(m[2])) : Math.round((Number(m[2]) / 100) * 255);
  if (val < 0 || val > 255) return null;
  const out = new Map<number, number>();
  for (const part of (m[1] ?? "").replace(/thru/g, "-").split(/[,+\s]+/).filter(Boolean)) {
    const r = part.split("-").map((x) => parseInt(x, 10));
    const a = r[0] ?? NaN, b = r[1] ?? a;
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b > 512 || a > b) return null;
    for (let c = a; c <= b; c++) out.set(c, val);
  }
  return out.size ? out : null;
}

export const pct = (v: number) => Math.round((v / 255) * 100);

type Fade = { from: Float32Array; to: Map<number, number>; start: number; dur: number };
type TauriWin = { __TAURI_INTERNALS__?: { invoke: (cmd: string, args: unknown) => Promise<unknown> } };

/** Holds the live levels of all universes, runs fades and sends one frame per universe at a fixed rate. */
export class DmxOut {
  levels = new Float32Array(DMX_CHANNELS + 1); // index = absolute address (1-5120)
  private fades: Fade[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private seq = 0;
  private subs = new Set<() => void>();
  settings: DmxSettings = DMX_DEFAULTS;
  onError: (m: string) => void = () => {};
  private errShown = false;
  private sentAt: number[] = [];
  private lastFailure = -Infinity;
  /** Successful complete universe batches, not the configured frame-rate or receiver connectivity. */
  outputHealth(now = performance.now()) {
    this.sentAt = this.sentAt.filter((at) => now - at < 1000);
    return { fps: this.sentAt.length, failed: now - this.lastFailure < 1000, hold: this.hold };
  }

  configure(s: DmxSettings | undefined) {
    this.settings = { ...DMX_DEFAULTS, ...s };
    this.levels.fill(0, this.channels + 1);
    for (const fade of this.fades) for (const ch of fade.to.keys()) if (!activeDmxAddress(ch, this.settings)) fade.to.delete(ch);
    this.fades = this.fades.filter((fade) => fade.to.size > 0);
    this.restart();
    this.subs.forEach((f) => f());
  }
  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  /** Universes in use, and the highest address they cover. */
  get universes() { return universeCount(this.settings); }
  get channels() { return this.universes * 512; }
  /** The 512 levels of one universe index (1-10). */
  snapshot(u = 1): Uint8Array { const o = new Uint8Array(512), base = (u - 1) * 512; for (let c = 1; c <= 512; c++) o[c - 1] = Math.round(this.levels[base + c] ?? 0); return o; }

  /** Apply a cue: only listed channels change, unless the cue is a full scene (others go to 0). */
  run(cue: Pick<DmxCue, "values" | "fade" | "full">, now = performance.now()) {
    const to = new Map<number, number>();
    if (cue.full) for (let c = 1; c <= this.channels; c++) to.set(c, 0);
    for (const v of cue.values) if (activeDmxAddress(v.ch, this.settings)) to.set(v.ch, v.v);
    this.fadeTo(to, cue.fade, now);
  }
  set(ch: number, v: number) { if (!activeDmxAddress(ch, this.settings)) return; this.fades.forEach((f) => f.to.delete(ch)); this.levels[ch] = Math.max(0, Math.min(255, Math.round(v))); this.tick(); }
  blackout(sec = 0) { const to = new Map<number, number>(); for (let c = 1; c <= DMX_CHANNELS; c++) to.set(c, 0); this.fadeTo(to, sec); }
  fadeTo(to: Map<number, number>, sec: number, now = performance.now()) {
    to = new Map([...to].filter(([c]) => activeDmxAddress(c, this.settings)));
    for (const f of this.fades) for (const c of to.keys()) f.to.delete(c); // latest takes precedence (LTP)
    if (sec <= 0) { for (const [c, v] of to) this.levels[c] = v; this.tick(); return; }
    this.fades.push({ from: this.levels.slice(), to, start: now, dur: sec * 1000 });
    this.restart();
  }
  /** Advance fades to `now`; exported for tests. */
  step(now = performance.now()) {
    this.fades = this.fades.filter((f) => {
      const k = Math.min(1, (now - f.start) / f.dur);
      for (const [c, v] of f.to) this.levels[c] = (f.from[c] ?? 0) + (v - (f.from[c] ?? 0)) * k;
      return k < 1 && f.to.size > 0;
    });
  }
  private tick() { this.step(); this.send(); this.subs.forEach((f) => f()); }
  private restart() {
    if (this.timer) clearInterval(this.timer);
    if (typeof window === "undefined") return;
    this.timer = setInterval(() => this.tick(), 1000 / Math.max(1, Math.min(44, this.settings.hz)));
  }
  /** Backup PC following a master: keep levels and fades up to date, but put nothing on the wire. */
  hold = false;
  private send() {
    const t = (globalThis as unknown as TauriWin).__TAURI_INTERNALS__;
    if (!t || this.hold) return;
    this.seq = (this.seq + 1) % 256;
    void Promise.all(this.frames(this.seq).map((f) => t.invoke("send_udp", { host: f.host, port: f.port, data: Array.from(f.data) }))).then(() => { this.errShown = false; this.sentAt = this.sentAt.filter((at) => performance.now() - at < 1000); this.sentAt.push(performance.now()); }, (e) => {
      this.lastFailure = performance.now();
      if (!this.errShown) { this.errShown = true; this.onError(tn("DMX kunne ikke sendes: {0}", String(e))); }
    });
  }
  /** One packet per universe in use; universe index 1 goes out on `settings.universe`, the next on the one after, and so on. */
  frames(seq = 0): { universe: number; host: string; port: number; data: Uint8Array }[] {
    const s = this.settings, sacn = s.protocol === "sacn", first = Math.max(1, Math.floor(s.universe) || 1);
    return Array.from({ length: this.universes }, (_, i) => {
      const universe = first + i, lv = this.snapshot(i + 1);
      return { universe, host: sacn && !s.host ? sacnHost(universe) : s.host || "2.255.255.255", port: sacn ? 5568 : 6454, data: sacn ? encodeSacn(lv, universe, seq) : encodeArtNet(lv, universe, seq) };
    });
  }
  dispose() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}

export const dmx = new DmxOut();
