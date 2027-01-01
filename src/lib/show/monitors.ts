import type { Cue, MonitorProfile, MonitorViewSet, Show } from "./types";
import { tn } from "@/lib/show/appI18n";

export const defaultMonitors = (): MonitorProfile[] => [
  { id: "singer", name: tn("Forsanger") },
  { id: "guitar", name: tn("Guitar") },
  { id: "bass", name: tn("Bas") },
  { id: "keys", name: tn("Keys") },
  { id: "drums", name: tn("Trommer") },
  { id: "tech", name: tn("Lys / Teknik") },
];

export function monitorBody(cue: { notes?: string; text?: string; monitorNotes?: Record<string, string> } | undefined, id?: string): string {
  const personal = id ? cue?.monitorNotes?.[id] : undefined;
  return personal?.trim() ? personal : [cue?.text, cue?.notes].filter(Boolean).join("\n\n");
}

export function removeMonitor(show: Show, id: string): Show {
  const clean = (cue: Cue): Cue => {
    const monitorNotes = { ...cue.monitorNotes };
    delete monitorNotes[id];
    const monitorView = { ...cue.monitorView };
    delete monitorView[id];
    const next = { ...cue, monitorNotes, ...(cue.monitorView ? { monitorView } : {}) };
    return next.type === "group" ? { ...next, children: next.children.map(clean) } : next;
  };
  return { ...show, monitors: (show.monitors ?? []).filter((m) => m.id !== id), songs: show.songs.map((song) => ({ ...song, cues: song.cues.map(clean) })) };
}
/** Monitor-visible fields for a cue. Groups show only children that have started by `elapsed`
 * seconds after group-GO (default 0 = not started yet); the latest started memo/note wins. */
export function monitorFields(c: Cue, elapsed = 0): { text: string; notes: string; monitorNotes: Record<string, string>; monitorView: ViewMap } {
  if (c.type !== "group") return { text: c.type === "memo" ? c.text : "", notes: "", monitorNotes: c.type === "memo" ? c.monitorNotes ?? {} : {}, monitorView: c.type === "memo" ? c.monitorView ?? {} : {} };
  const kids = c.children.filter((k) => (k.preWait ?? 0) <= elapsed).map((k) => monitorFields(k, elapsed - (k.preWait ?? 0)));
  let text = ""; let notes = "";
  const monitorNotes: Record<string, string> = {};
  const monitorView: ViewMap = {};
  for (const k of kids) {
    Object.assign(monitorView, k.monitorView);
    if (k.text.trim()) text = k.text;
    if (k.notes.trim()) notes = k.notes;
    for (const [id, t] of Object.entries(k.monitorNotes)) if (t.trim()) monitorNotes[id] = t;
  }
  return { text, notes, monitorNotes, monitorView };
}

type ViewMap = Record<string, MonitorViewSet>;
/** An explicit follow choice survives empty cues, until this role is edited again. */
export function followsShared(flat: { monitorView?: ViewMap; monitorNotes?: Record<string, string> }[], idx: number, id?: string): boolean {
  if (!id) return false;
  for (let i = Math.min(idx, flat.length - 1); i >= 0; i--) {
    const row = flat[i];
    const own = row?.monitorView?.[id];
    if (own) return own.followShared === true;
    if (row?.monitorNotes?.[id]?.trim()) return false;
  }
  return false;
}
export interface MonitorView { text: boolean; go: boolean; next: boolean; header: boolean; blank: boolean }
export const DEFAULT_VIEW: MonitorView = { text: true, go: false, next: false, header: true, blank: false };
export const VIEW_PARTS: { key: keyof MonitorView; label: string }[] = [
  { key: "text", label: "Text & chords" },
  { key: "next", label: "Next scene (show label)" },
  { key: "header", label: "Current scene bar" },
  { key: "blank", label: "Blank screen" },
];
/** What monitor `id` shows at cue `idx`: the latest choice made at or before it – the monitor's own entry on a cue wins over that cue's shared one – else everything on. */
export function monitorViewAt(flat: { monitorView?: ViewMap }[], idx: number, id?: string): MonitorView {
  if (followsShared(flat, idx, id)) id = undefined;
  for (let i = Math.min(idx, flat.length - 1); i >= 0; i--) {
    const m = flat[i]?.monitorView;
    const v = (id ? m?.[id] : undefined) ?? m?.[""];
    if (v) return { ...DEFAULT_VIEW, ...v, go: false };
  }
  return DEFAULT_VIEW;
}
/** For the editor of one cue: what monitor `id` shows just before it (the choice and the text it keeps when this cue leaves them alone). */
export function monitorBefore(show: Show, cueId: string, id?: string): { view: MonitorView; text: string } {
  const rows = show.songs.flatMap((s) => s.cues.map((c) => ({ id: c.id, ...monitorFields(c, Infinity) })));
  const at = rows.findIndex((r) => r.id === cueId);
  if (at <= 0) return { view: DEFAULT_VIEW, text: "" };
  const textId = followsShared(rows, at - 1, id) ? undefined : id;
  return { view: monitorViewAt(rows, at - 1, id), text: monitorBody(rows[stickyIndex(rows, at - 1, textId)], textId) };
}

/** How many seconds of a live group have "revealed" children – snapped to the last child start so state only changes at child starts. */
export function revealedAt(c: Cue | undefined, elapsed: number): number {
  if (!c || c.type !== "group") return 0;
  return c.children.reduce((m, k) => ((k.preWait ?? 0) <= elapsed ? Math.max(m, k.preWait ?? 0) : m), 0);
}

/** Sticky memo: the cue whose text stays on screen – the standby cue if it has text, else the latest earlier one. */
export function stickyIndex<T extends { notes?: string; text?: string; monitorNotes?: Record<string, string> }>(flat: T[], idx: number, id?: string): number {
  for (let i = idx; i >= 0; i--) if (monitorBody(flat[i], id).trim()) return i;
  return idx;
}

type MonCue = { notes?: string; text?: string; monitorNotes?: Record<string, string> };
/** Who gets new content when this cue goes live: "" = the shared text every monitor falls back to, then each monitor with a note of its own. */
export function monitorChanges(c: MonCue, monitors: MonitorProfile[]): string[] {
  return [...(monitorBody(c).trim() ? [""] : []), ...monitors.filter((m) => c.monitorNotes?.[m.id]?.trim()).map((m) => m.id)];
}
/** Index of the next cue after `idx` that changes what monitor `id` shows; -1 when nothing more changes. */
export function nextMonitorChange(flat: MonCue[], idx: number, id?: string): number {
  for (let i = idx + 1; i < flat.length; i++) if (monitorBody(flat[i], id).trim()) return i;
  return -1;
}
/** The cue a monitor is on: the live cue, else the one before standby (standby itself at show start) – same rule as the stage monitor page. */
export function monitorIndex(ids: string[], liveId: string | null, standbyId: string | null): number {
  const live = liveId ? ids.indexOf(liveId) : -1;
  const s = standbyId ? ids.indexOf(standbyId) : -1;
  return live >= 0 ? live : s > 0 ? s - 1 : s;
}

/** How the monitor overview on the console looks – a per-device preference, never show data. */
export type WallPrefs = { follow: "live" | "selected"; size: "s" | "l" };
export const WALL_KEY = "stagecue.monitorwall";
export function readWallPrefs(raw: string | null): WallPrefs {
  let j: Partial<WallPrefs> = {};
  try { j = JSON.parse(raw || "{}") as Partial<WallPrefs>; } catch { /* keep defaults */ }
  return { follow: j?.follow === "live" ? "live" : "selected", size: j?.size === "l" ? "l" : "s" };
}

export type MonitorRow = { id: string; name: string; song: string; text?: string; notes?: string; monitorNotes?: Record<string, string>; monitorView?: ViewMap };
/** Same frame selection for console, internet and local monitor. Never exposes the operator's GO phrase. */
export function monitorFrame(rows: MonitorRow[], idx: number, id?: string) {
  const current = rows[idx];
  const textId = followsShared(rows, idx, id) ? undefined : id;
  const source = rows[stickyIndex(rows, idx, textId)];
  const next = rows.slice(Math.max(0, idx + 1)).find((r) => r.song !== current?.song);
  return { current, body: monitorBody(source, textId), view: monitorViewAt(rows, idx, id), next };
}
