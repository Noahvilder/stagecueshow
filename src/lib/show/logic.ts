import type { MidiKind, Cue, CueType, MidiMsg, Show } from "./types";
import { tn, loc } from "@/lib/show/appI18n";
import { defaultMonitors } from "./monitors";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const TYPE_LABEL: Record<CueType, string> = loc({
  audio: "Lyd",
  video: "Video",
  image: "Billede",
  midi: "MIDI",
  osc: "OSC",
  fade: "Fade",
  stop: "Stop",
  pause: "Pause",
  wait: "Vent",
  memo: "Monitor",
  dmx: "Lys",
  group: "Gruppe",
});

export const DEFAULT_TYPE_COLORS: Record<CueType, string> = {
  audio: "#22c55e",
  video: "#06b6d4",
  image: "#facc15",
  midi: "#3b82f6",
  osc: "#06b6d4",
  fade: "#f59e0b",
  stop: "#ef4444",
  pause: "#a855f7",
  wait: "#94a3b8",
  memo: "#facc15",
  dmx: "#fb923c",
  group: "#ec4899",
};

export function cueColor(show: Show, cue: Cue): string {
  return cue.color || show.typeColors[cue.type] || DEFAULT_TYPE_COLORS[cue.type];
}

export const flatten = (show: Show): Cue[] => show.songs.flatMap((s) => s.cues);

/** Cues including the children of group cues (for target lists / preloading). */
export const deepCues = (cues: Cue[]): Cue[] => cues.flatMap((c) => (c.type === "group" ? [c, ...deepCues(c.children)] : [c]));

export type GroupMode = "parallel" | "sequence" | "shuffle";
export interface GroupPlay { mode?: GroupMode; loop?: boolean; gap?: number }
export const isPlaylist = (g: GroupPlay) => g.mode === "sequence" || g.mode === "shuffle";

/** Parallel: longest pre-wait + duration. Playlist: all items back to back plus gaps; endless when it repeats. */
export function groupDuration(children: Cue[], dur: (c: Cue) => number, play: GroupPlay = {}): number {
  if (!isPlaylist(play)) return children.reduce((m, c) => Math.max(m, c.preWait + dur(c)), 0);
  if (!children.length) return 0;
  if (play.loop) return Infinity;
  const gap = Math.max(0, play.gap || 0);
  return children.reduce((m, c) => m + c.preWait + dur(c), 0) + gap * (children.length - 1);
}

/** Order the children of a playlist are played in; shuffle uses each item exactly once per round. */
export function playlistOrder(n: number, mode: GroupMode | undefined, rnd: () => number = Math.random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  if (mode !== "shuffle") return order;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Index of the next cue waiting for GO after firing `fired` (and its auto-follow chain). -1 if none. */
export function nextStandbyIndex(flat: Cue[], fired: number): number {
  let j = fired;
  while (j < flat.length && flat[j]!.follow !== "manual") j++;
  return j + 1 < flat.length ? j + 1 : -1;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v || 0)));

export function midiBytes(m: MidiMsg): number[] {
  const ch = clamp(m.channel, 1, 16) - 1;
  const d1 = clamp(m.data1, 0, 127);
  const d2 = clamp(m.data2, 0, 127);
  switch (m.kind) {
    case "noteon":
      return [0x90 | ch, d1, d2];
    case "noteoff":
      return [0x80 | ch, d1, d2];
    case "cc":
    case "lfo": // one value of the sweep; the engine sends the moving values
      return [0xb0 | ch, d1, d2];
    case "pc":
      return [0xc0 | ch, d1];
    case "polyat":
      return [0xa0 | ch, d1, d2];
    case "chanat":
      return [0xd0 | ch, d1];
    case "pitchbend": {
      const v = clamp(m.data1, 0, 16383);
      return [0xe0 | ch, v & 0x7f, v >> 7];
    }
    case "start":
      return [0xfa];
    case "continue":
      return [0xfb];
    case "stop":
      return [0xfc];
    case "clock":
      return [0xf8];
  }
}

type Field = { label: string; max: number; note?: boolean };
/** UI metadata for every MIDI message kind (shared by PC and phone editors). */
export const MIDI_KINDS: { kind: MidiKind; label: string; channel: boolean; d1?: Field; d2?: Field; def1?: number; def2?: number }[] = loc([
  { kind: "noteon", label: "Note On", channel: true, d1: { label: "Note", max: 127, note: true }, d2: { label: "Velocity", max: 127 } },
  { kind: "noteoff", label: "Note Off", channel: true, d1: { label: "Note", max: 127, note: true }, d2: { label: "Velocity", max: 127 } },
  { kind: "cc", label: "Control Change (CC)", channel: true, d1: { label: "CC#", max: 127 }, d2: { label: "Værdi", max: 127 } },
  { kind: "lfo", label: "CC LFO / Sweep", channel: true, d1: { label: "CC#", max: 127 } },
  { kind: "pc", label: "Program Change", channel: true, d1: { label: "Program", max: 127 } },
  { kind: "polyat", label: "Poly Aftertouch", channel: true, d1: { label: "Note", max: 127, note: true }, d2: { label: "Tryk", max: 127 } },
  { kind: "chanat", label: "Channel Aftertouch", channel: true, d1: { label: "Tryk", max: 127 } },
  { kind: "pitchbend", label: "Pitch Bend", channel: true, d1: { label: "Værdi (8192 = midt)", max: 16383 }, def1: 8192 },
  { kind: "start", label: "Start (transport)", channel: false },
  { kind: "stop", label: "Stop (transport)", channel: false },
  { kind: "continue", label: "Continue (transport)", channel: false },
  { kind: "clock", label: "Clock tick", channel: false },
], ["label"]);
export const midiKindInfo = (k: MidiKind) => MIDI_KINDS.find((x) => x.kind === k) ?? MIDI_KINDS[0]!;
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** 60 → "C4" */
export const noteName = (n: number) => `${NOTES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;

export const dbToGain = (db: number) => (db <= -60 ? 0 : Math.pow(10, db / 20));

export function fmt(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec)) return "--:--";
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, "0")}:${r.toFixed(1).padStart(4, "0")}`;
}

/** Time display: "hms" = H:MM:SS (hours only when needed), "sec" = seconds only. */
export function fmtTime(sec: number | null | undefined, mode: "hms" | "sec"): string {
  if (sec == null || !isFinite(sec)) return mode === "sec" ? "--" : "--:--";
  const s = Math.max(0, sec);
  if (mode === "sec") return `${s.toFixed(1)}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = (s % 60).toFixed(1).padStart(4, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${String(m).padStart(2, "0")}:${r}`;
}

export function newCue(type: CueType, defaults?: Show["cueDefaults"]): Cue {
  const raw = rawCue(type);
  const d = defaults?.[type];
  if (!d) return raw;
  const merged = { ...raw, ...d, id: raw.id, type } as Cue;
  if (merged.type === "midi") merged.messages = merged.messages.map((m) => ({ ...m, id: uid() }));
  if (merged.type === "audio" || merged.type === "video" || merged.type === "image") { merged.fileId = null; merged.fileName = ""; }
  if (merged.type === "group") merged.children = [];
  return merged;
}

/** Strip per-instance fields so a cue can serve as the default for its type. */
export function cueAsDefault(c: Cue): Record<string, unknown> {
  const { id: _i, monitorNotes: _m, monitorView: _v, number: _n, ref: _r, orderOk: _o, ...rest } = c as unknown as Record<string, unknown>;
  for (const k of ["fileId", "fileName", "startTime", "endTime", "markers", "children"]) delete rest[k];
  return rest;
}

function rawCue(type: CueType): Cue {
  const base = { id: uid(), name: TYPE_LABEL[type], follow: "manual" as const, preWait: 0, postWait: 0 };
  switch (type) {
    case "audio":
      return { ...base, type, fileId: null, fileName: "", volume: 0, pan: 0, fadeIn: 0, fadeOut: 0, loop: false, outputId: "" };
    case "video":
    case "image":
      return { ...base, type, fileId: null, fileName: "", fadeIn: 0, fadeOut: 0, duration: 0, loop: false, fit: "contain", muted: true, volume: 0, outputId: "" };
    case "midi":
      return { ...base, type, messages: [newMidiMsg()] };
    case "osc":
      return { ...base, type, host: "127.0.0.1", port: 7700, address: "/", args: "" };
    case "fade":
      return { ...base, type, target: "all", volume: -60, duration: 3, stopAfter: true };
    case "stop":
      return { ...base, type, target: "all", duration: 0 };
    case "pause":
      return { ...base, type, target: "all" };
    case "wait":
      return { ...base, type, duration: 5 };
    case "memo":
      return { ...base, type, text: "" };
    case "dmx":
      return { ...base, type, fade: 3, values: [] };
    case "group":
      return { ...base, type, children: [] };
  }
}

export const newMidiMsg = (): MidiMsg => ({ id: uid(), port: "", kind: "noteon", channel: 1, data1: 60, data2: 127 });

export function emptyShow(): Show {
  return {
    version: 1,
    name: tn("Nyt show"),
    panicFade: 2,
    typeColors: {},
    monitors: defaultMonitors(),
    songs: [{ id: uid(), name: tn("Sang 1"), cues: [] }],
  };
}

export function moveCue(show: Show, cueId: string, toSong: string, beforeId: string | null): Show {
  show = ensureNumbers(show);
  let moving: Cue | undefined;
  const songs = show.songs.map((s) => ({
    ...s,
    cues: s.cues.filter((c) => (c.id === cueId ? ((moving = c), false) : true)),
  }));
  if (!moving) return show;
  const target = songs.find((s) => s.id === toSong);
  if (!target) return show;
  const idx = beforeId ? target.cues.findIndex((c) => c.id === beforeId) : -1;
  if (idx < 0) target.cues.push(moving);
  else target.cues.splice(idx, 0, moving);
  return { ...show, songs };
}

export function moveSong(show: Show, songId: string, beforeId: string | null): Show {
  show = ensureNumbers(show);
  const song = show.songs.find((s) => s.id === songId);
  if (!song || songId === beforeId) return show;
  const rest = show.songs.filter((s) => s.id !== songId);
  const idx = beforeId ? rest.findIndex((s) => s.id === beforeId) : -1;
  if (idx < 0) rest.push(song);
  else rest.splice(idx, 0, song);
  return { ...show, songs: rest };
}

export function parseShow(text: string): Show {
  const d = JSON.parse(text);
  if (!d || !Array.isArray(d.songs)) throw new Error(tn("Ugyldig show-fil"));
  return ensureNumbers({ ...emptyShow(), ...d, typeColors: d.typeColors ?? {} });
}

/** Playable [start, end] window of an audio file after trim. */
export function trimSpan(dur: number, startTime = 0, endTime = 0): { start: number; end: number; len: number } {
  const start = Math.max(0, Math.min(startTime || 0, Math.max(0, dur - 0.01)));
  let end = endTime && endTime > 0 ? Math.min(endTime, dur) : dur;
  if (end <= start) end = dur;
  return { start, end, len: end - start };
}

/** Insert a new cue: right after the selected cue, else first in the selected song, else last in the last song. */
export function insertCue(show: Show, cue: Cue, selectedCueId: string | null, selectedSongId: string | null): Show {
  return ensureNumbers(insertUnnumberedCue(ensureNumbers(show), cue, selectedCueId, selectedSongId));
}

function insertUnnumberedCue(show: Show, cue: Cue, selectedCueId: string | null, selectedSongId: string | null): Show {
  const songs = [...show.songs];
  let si = selectedCueId ? songs.findIndex((sg) => sg.cues.some((x) => x.id === selectedCueId)) : -1;
  if (si >= 0) {
    const cues = [...songs[si]!.cues];
    cues.splice(cues.findIndex((x) => x.id === selectedCueId) + 1, 0, cue);
    songs[si] = { ...songs[si]!, cues };
    return { ...show, songs };
  }
  si = selectedSongId ? songs.findIndex((sg) => sg.id === selectedSongId) : -1;
  if (si >= 0) { songs[si] = { ...songs[si]!, cues: [cue, ...songs[si]!.cues] }; return { ...show, songs }; }
  si = songs.length - 1;
  if (si < 0) return { ...show, songs: [{ id: uid(), name: tn("Sang 1"), cues: [cue] }] };
  songs[si] = { ...songs[si]!, cues: [...songs[si]!.cues, cue] };
  return { ...show, songs };
}

/** Move a cue one step up/down within its song. */
export function shiftCue(show: Show, cueId: string, d: -1 | 1): Show {
  show = ensureNumbers(show);
  return { ...show, songs: show.songs.map((sg) => {
    const i = sg.cues.findIndex((c) => c.id === cueId); const j = i + d;
    if (i < 0 || j < 0 || j >= sg.cues.length) return sg;
    const cues = [...sg.cues]; [cues[i], cues[j]] = [cues[j]!, cues[i]!]; return { ...sg, cues };
  }) };
}

/** Numeric value of a cue number ("1.5" → 1.5); NaN when the cue has none. */
export const cueNum = (c: { number?: string }): number => {
  const n = c.number?.trim();
  return n && /^\d+(?:[.,]\d+)?$/.test(n) ? Number(n.replace(",", ".")) : NaN;
};

const fmtNum = (n: number, d: number) => String(Number(n.toFixed(d)));

/** A free cue number strictly between two numbers (whole if one fits, else decimals), or after `p` when `n` is undefined. */
export function numberBetween(p: number, n: number | undefined, used: Set<string>): string | null {
  const whole = Math.floor(p) + 1;
  if (n === undefined) { let w = whole; while (used.has(String(w))) w++; return String(w); }
  if (!(p < n)) return null;
  if (whole < n && !used.has(String(whole))) return String(whole);
  for (let d = 1; d <= 4; d++) {
    const s = fmtNum((p + n) / 2, d); const v = Number(s);
    if (v > p && v < n && !used.has(s)) return s;
  }
  return null;
}

/** Free numbers for `k` new cues in a row between `p` and `n`. */
function numberRun(p: number, n: number | undefined, k: number, used: Set<string>, max: number): string[] {
  const out: string[] = [];
  const take = (s: string) => { out.push(s); used.add(s); };
  if (n !== undefined && p < n) {
    if (k === 1) { const s = numberBetween(p, n, used); if (s) { take(s); return out; } }
    else if (Math.floor(p) + k < n && Array.from({ length: k }, (_, i) => String(Math.floor(p) + 1 + i)).every((s) => !used.has(s))) {
      for (let i = 1; i <= k; i++) take(String(Math.floor(p) + i));
      return out;
    } else for (let d = 1; d <= 4; d++) {
      const vals = Array.from({ length: k }, (_, i) => fmtNum(p + (i + 1) * 10 ** -d, d));
      if (vals.every((s) => Number(s) > p && Number(s) < n && !used.has(s))) { vals.forEach(take); return out; }
    }
    p = max; // no room here: continue after the highest number; the show check flags the order
  }
  for (let i = 0; i < k; i++) { const s = numberBetween(p, undefined, used)!; take(s); p = Number(s); }
  return out;
}

/**
 * Give every cue a stored number, so moving cues never changes a number.
 * First run on an older show freezes the list positions that were displayed; after that
 * (`numbered`), a new cue gets a free number that fits where it was inserted.
 * Returns the same object when nothing is missing.
 */
export function ensureNumbers(show: Show): Show {
  const flat = show.songs.flatMap((s) => s.cues);
  if (show.numbered && flat.every((c) => c.number)) return show;
  const given = new Map<string, string>();
  if (!show.numbered) flat.forEach((c, i) => { if (!c.number) given.set(c.id, String(i + 1)); });
  else {
    const used = new Set(flat.map((c) => c.number).filter((x): x is string => !!x));
    const max = flat.reduce((m, c) => { const v = cueNum(c); return v > m ? v : m; }, 0);
    let prev = 0;
    for (let i = 0; i < flat.length; i++) {
      const c = flat[i]!;
      if (c.number) { const v = cueNum(c); if (!Number.isNaN(v)) prev = v; continue; }
      let j = i; while (j < flat.length && !flat[j]!.number) j++;
      const nv = j < flat.length ? cueNum(flat[j]!) : NaN;
      const nums = numberRun(prev, Number.isNaN(nv) ? undefined : nv, j - i, used, max);
      for (let k = i; k < j; k++) given.set(flat[k]!.id, nums[k - i]!);
      prev = Number(nums[nums.length - 1]); i = j - 1;
    }
  }
  return { ...show, numbered: true, songs: show.songs.map((s) => (s.cues.some((c) => given.has(c.id)) ? { ...s, cues: s.cues.map((c) => (given.has(c.id) ? { ...c, number: given.get(c.id)! } : c)) } : s)) };
}

/** Renumber every cue 1, 2, 3 … in list order (an explicit user action). */
export function renumberAll(show: Show): Show {
  let n = 0;
  return { ...show, numbered: true, songs: show.songs.map((s) => ({ ...s, cues: s.cues.map((c) => { const { orderOk: _ok, ...rest } = c; return { ...rest, number: String(++n) } as Cue; }) })) };
}
