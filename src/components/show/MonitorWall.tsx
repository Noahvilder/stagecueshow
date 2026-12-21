import { useEffect, useMemo, useState } from "react";
import { monitorBody, monitorFields, monitorIndex, nextMonitorChange, readWallPrefs, stickyIndex, WALL_KEY, type WallPrefs } from "@/lib/show/monitors";
import type { Cue, MonitorProfile, Show } from "@/lib/show/types";
import { ChordText } from "./StageViewer";

type Row = { id: string; name: string; number: string; song: string; color?: string; type: Cue["type"]; text: string; notes: string; monitorNotes: Record<string, string> };
const SHARED: MonitorProfile = { id: "", name: "Shared", mode: "lyrics" };
const label = (c?: Row) => (c ? `${c.number} · ${c.name}` : "—");

/** Every top-level cue as the monitors see it. `full` shows a group with all its memos revealed (editing); otherwise only what has started (playback). */
function useRows(show: Show, liveId: string | null, reveal: number, full: boolean): Row[] {
  return useMemo(() => {
    let n = 0;
    return show.songs.flatMap((s) => s.cues.map((c) => {
      n++;
      return { id: c.id, name: c.name, number: c.number || String(n), song: s.name, type: c.type, ...(c.color ? { color: c.color } : {}), ...monitorFields(c, full ? Infinity : c.id === liveId ? reveal : 0) };
    }));
  }, [show, liveId, reveal, full]);
}

export function useWallPrefs(): [WallPrefs, (p: Partial<WallPrefs>) => void] {
  const [prefs, setPrefs] = useState<WallPrefs>(() => readWallPrefs(null));
  useEffect(() => setPrefs(readWallPrefs(localStorage.getItem(WALL_KEY))), []);
  return [prefs, (p) => setPrefs((cur) => { const next = { ...cur, ...p }; localStorage.setItem(WALL_KEY, JSON.stringify(next)); return next; })];
}

type Common = { show: Show; liveId: string | null; standbyId: string | null; selectedId: string | null; reveal: number };

/** Small live tiles, one per stage monitor, showing what each one displays. Click a tile to open it full size. */
export function MonitorWall(props: Common & { onOpen: (monitor: string, cueId: string | null) => void }) {
  const [prefs, setPrefs] = useWallPrefs();
  const selected = prefs.follow === "selected";
  const rows = useRows(props.show, props.liveId, props.reveal, selected);
  const ids = rows.map((r) => r.id);
  const sel = selected && props.selectedId ? ids.indexOf(props.selectedId) : -1;
  const idx = sel >= 0 ? sel : monitorIndex(ids, props.liveId, props.standbyId);
  const cur = rows[idx];
  const seg = (on: boolean) => `rounded px-2 py-1 text-xs font-semibold ${on ? "bg-standby text-standby-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`;
  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <div role="group" aria-label="Monitors follow" className="flex items-center gap-1">
          <span className="text-muted-foreground">Show</span>
          <button type="button" aria-pressed={selected} className={seg(selected)} onClick={() => setPrefs({ follow: "selected" })}>Selected cue</button>
          <button type="button" aria-pressed={!selected} className={seg(!selected)} onClick={() => setPrefs({ follow: "live" })}>Playback</button>
        </div>
        <div role="group" aria-label="Tile size" className="flex items-center gap-1">
          <span className="text-muted-foreground">Size</span>
          <button type="button" aria-pressed={prefs.size === "s"} className={seg(prefs.size === "s")} onClick={() => setPrefs({ size: "s" })}>Small</button>
          <button type="button" aria-pressed={prefs.size === "l"} className={seg(prefs.size === "l")} onClick={() => setPrefs({ size: "l" })}>Large</button>
        </div>
        <span data-testid="wall-cue" className="min-w-0 truncate font-semibold">{label(cur)}</span>
      </div>
      <div className={`grid gap-2 ${prefs.size === "l" ? "grid-cols-[repeat(auto-fill,minmax(260px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(160px,1fr))]"}`}>
        {[SHARED, ...(props.show.monitors ?? [])].map((m) => {
          const id = m.id || undefined;
          const from = idx >= 0 ? rows[stickyIndex(rows, idx, id)] : undefined;
          const body = monitorBody(from, id);
          const own = !!(m.id && from?.monitorNotes[m.id]?.trim());
          const next = rows[nextMonitorChange(rows, idx, id)];
          return (
            <button key={m.id} type="button" aria-label={`Open monitor ${m.name}`} onClick={() => props.onOpen(m.id, cur?.id ?? null)}
              className="flex aspect-video min-w-0 flex-col overflow-hidden rounded border-2 border-border bg-background text-left hover:border-standby focus-visible:border-standby focus-visible:outline-none">
              <div className="flex items-center gap-1 border-b border-border bg-muted px-2 py-1 text-xs font-bold">
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                {own && <span className="shrink-0 rounded bg-standby px-1 text-[10px] text-standby-foreground">Own note</span>}
              </div>
              <div className="min-h-0 flex-1 overflow-hidden px-2 py-1">
                {body.trim()
                  ? <ChordText src={body} size={prefs.size === "l" ? "text-sm" : "text-[11px]"} />
                  : <span className="text-xs text-muted-foreground">No text</span>}
              </div>
              <div className="truncate border-t border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                {from && from.id !== cur?.id && body.trim() ? `Since ${from.number} · ` : ""}{next ? `Next change: ${label(next)}` : "No more changes"}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One monitor at full size with its note editor beside it. Esc or ✕ returns to the small tiles. */
export function MonitorFocus(props: Common & { monitor: string; cueId: string | null; locked: boolean; onMonitor: (id: string) => void; onSelect: (cueId: string) => void; onChange: (cueId: string, patch: Partial<Cue>) => void; onClose: () => void }) {
  const rows = useRows(props.show, props.liveId, props.reveal, true);
  const ids = rows.map((r) => r.id);
  const [cueId, setCueId] = useState(props.cueId);
  const at = cueId ? ids.indexOf(cueId) : -1;
  const idx = at >= 0 ? at : monitorIndex(ids, props.liveId, props.standbyId);
  const cur = rows[idx];
  const monitors = [SHARED, ...(props.show.monitors ?? [])];
  const m = monitors.find((x) => x.id === props.monitor) ?? SHARED;
  const id = m.id || undefined;
  const from = idx >= 0 ? rows[stickyIndex(rows, idx, id)] : undefined;
  const body = monitorBody(from, id);
  const next = rows[idx + 1];
  const changes = rows.filter((r) => monitorBody(r, id).trim());
  const raw = props.show.songs.flatMap((s) => s.cues).find((c) => c.id === cur?.id);
  const { onClose } = props;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const go = (i: number) => { const r = rows[i]; if (r) { setCueId(r.id); props.onSelect(r.id); } };
  const field = "w-full rounded border border-input bg-input p-3 font-mono text-base outline-none focus:border-ring";
  const shared = raw ? [raw.type === "memo" ? raw.text : "", raw.notes ?? ""].filter((x) => x.trim()).join("\n\n") : "";
  return (
    <div role="dialog" aria-label={`Monitor ${m.name}`} className="fixed inset-0 z-[100000] flex flex-col bg-background text-foreground">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
        <div role="tablist" aria-label="Stage monitors" className="flex min-w-0 flex-1 flex-wrap gap-1">
          {monitors.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === m.id} onClick={() => props.onMonitor(x.id)}
            className={`rounded px-3 py-1.5 text-sm font-semibold ${x.id === m.id ? "bg-standby text-standby-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{x.name}{cur && (x.id ? cur.monitorNotes[x.id]?.trim() : monitorBody(cur).trim()) ? " •" : ""}</button>)}
        </div>
        <button type="button" onClick={onClose} className="shrink-0 rounded bg-secondary px-3 py-1.5 text-sm font-bold hover:bg-accent">✕ All monitors <span className="font-mono text-xs text-muted-foreground">Esc</span></button>
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-1">
        <section aria-label="Monitor preview" className="flex min-h-0 flex-col border-b border-border lg:border-b-0 lg:border-r">
          <header className="flex items-baseline justify-between gap-4 border-b border-border px-6 py-3">
            <div className="truncate text-2xl font-black text-standby">{cur?.song ?? "—"}</div>
            <div className="truncate text-xl font-bold" style={{ color: cur?.color }}>{cur?.name ?? ""}</div>
          </header>
          <div data-testid="monitor-preview" className="min-h-0 flex-1 overflow-auto px-6 py-4">
            {m.mode === "hud" && <div className="mb-4 break-words text-5xl font-black leading-none" style={{ color: cur?.color }}>{cur?.name ?? "—"}</div>}
            {body.trim() ? <ChordText src={body} size="text-4xl" /> : <div className="text-2xl text-muted-foreground">No text on this cue</div>}
          </div>
          {next && <footer className="border-t border-border bg-card px-6 py-2 text-xl"><span className="text-muted-foreground">Next: </span><b>{next.name}</b></footer>}
        </section>
        <section aria-label="Monitor notes" className="flex min-h-0 flex-col gap-3 overflow-auto p-3">
          <div className="flex items-center gap-2">
            <button type="button" disabled={idx <= 0} onClick={() => go(idx - 1)} className="rounded bg-secondary px-3 py-2 text-sm font-bold disabled:opacity-40">◀ Previous cue</button>
            <div data-testid="focus-cue" className="min-w-0 flex-1 truncate text-center text-sm font-bold">{label(cur)}</div>
            <button type="button" disabled={idx < 0 || idx >= rows.length - 1} onClick={() => go(idx + 1)} className="rounded bg-secondary px-3 py-2 text-sm font-bold disabled:opacity-40">Next cue ▶</button>
          </div>
          {!raw ? <p className="text-sm text-muted-foreground">Add a cue to write monitor notes.</p> : m.id ? <>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Note for {m.name} on this cue
              <textarea rows={8} readOnly={props.locked} className={field} placeholder={shared ? "Empty – this monitor shows the shared text" : "Empty – this monitor keeps its earlier text"} value={raw.monitorNotes?.[m.id] ?? ""} onChange={(e) => props.onChange(raw.id, { monitorNotes: { ...raw.monitorNotes, [m.id]: e.target.value } })} />
            </label>
            {!props.locked && <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!shared} onClick={() => props.onChange(raw.id, { monitorNotes: { ...raw.monitorNotes, [m.id]: shared } })} className="rounded bg-secondary px-3 py-1.5 text-sm font-semibold disabled:opacity-40">Copy shared text</button>
              <button type="button" disabled={!raw.monitorNotes?.[m.id]} onClick={() => props.onChange(raw.id, { monitorNotes: { ...raw.monitorNotes, [m.id]: "" } })} className="rounded bg-secondary px-3 py-1.5 text-sm font-semibold disabled:opacity-40">Clear note</button>
            </div>}
          </> : <>
            {raw.type === "memo" && <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Memo text for every monitor
              <textarea rows={6} readOnly={props.locked} className={field} value={raw.text} onChange={(e) => props.onChange(raw.id, { text: e.target.value } as Partial<Cue>)} />
            </label>}
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Shared notes on this cue
              <textarea rows={6} readOnly={props.locked} className={field} value={raw.notes ?? ""} onChange={(e) => props.onChange(raw.id, { notes: e.target.value })} />
            </label>
          </>}
          {from && from.id !== cur?.id && body.trim() && <p className="text-xs text-muted-foreground">Still showing the text from {label(from)}.</p>}
          <div className="flex min-h-0 flex-col gap-1">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">When {m.name} changes</h3>
            {!changes.length && <p className="text-sm text-muted-foreground">Nothing in this show changes this monitor yet.</p>}
            <ul className="flex flex-col">
              {changes.map((r) => <li key={r.id} className="border-b border-border/40 last:border-b-0">
                <button type="button" onClick={() => go(ids.indexOf(r.id))} aria-current={r.id === cur?.id} className={`flex w-full items-baseline gap-2 px-2 py-1.5 text-left text-sm hover:bg-secondary ${r.id === cur?.id ? "bg-accent font-bold" : ""}`}>
                  <span className="w-10 shrink-0 font-mono text-xs text-muted-foreground">{r.number}</span>
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  {m.id && r.monitorNotes[m.id]?.trim() ? <span className="shrink-0 text-[11px] text-standby">Own note</span> : null}
                </button>
              </li>)}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
