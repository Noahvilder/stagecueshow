import { useEffect, useMemo, useState } from 'react';
import { monitorFields, monitorIndex, readWallPrefs, WALL_KEY, type WallPrefs, type MonitorRow } from '@/lib/show/monitors';
import type { Cue, Show } from '@/lib/show/types';
import { MonitorMini, MonitorScreen } from './MonitorScreen';
import { MonitorEditor } from './MonitorEditor';

type Common = { show: Show; liveId: string | null; standbyId: string | null; selectedId: string | null; reveal: number };
function useRows(p: Common, full: boolean): MonitorRow[] {
  return useMemo(() => p.show.songs.flatMap(s => s.cues.map(c => ({ id: c.id, name: c.name, song: s.name, ...monitorFields(c, full ? Infinity : c.id === p.liveId ? p.reveal : 0) }))), [p.show, p.liveId, p.reveal, full]);
}
export function useWallPrefs(): [WallPrefs, (p: Partial<WallPrefs>) => void] {
  const [prefs, setPrefs] = useState<WallPrefs>(() => readWallPrefs(null));
  useEffect(() => setPrefs(readWallPrefs(localStorage.getItem(WALL_KEY))), []);
  return [prefs, p => setPrefs(cur => { const next = { ...cur, ...p }; localStorage.setItem(WALL_KEY, JSON.stringify(next)); return next; })];
}
export function MonitorWall(p: Common & { onOpen: (monitor: string, cueId: string | null) => void }) {
  const [prefs, setPrefs] = useWallPrefs();
  const rows = useRows(p, prefs.follow === 'selected');
  const ids = rows.map(r => r.id);
  const selected = prefs.follow === 'selected' ? ids.indexOf(p.selectedId ?? '') : -1;
  const idx = selected >= 0 ? selected : monitorIndex(ids, p.liveId, p.standbyId);
  return <div className="flex flex-col gap-3 p-2">
    <div className="flex flex-wrap gap-2 text-xs"><button aria-pressed={prefs.follow === 'selected'} className="rounded bg-secondary px-2 py-1" onClick={() => setPrefs({ follow: 'selected' })}>Selected cue</button><button aria-pressed={prefs.follow === 'live'} className="rounded bg-secondary px-2 py-1" onClick={() => setPrefs({ follow: 'live' })}>Playback</button><button className="rounded bg-secondary px-2 py-1" onClick={() => setPrefs({ size: prefs.size === 's' ? 'l' : 's' })}>Tile size: {prefs.size === 's' ? 'Small' : 'Large'}</button><span data-testid="wall-cue">{rows[idx]?.name ?? '—'}</span></div>
    <div className={`grid gap-2 ${prefs.size === 'l' ? 'grid-cols-[repeat(auto-fill,minmax(260px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(160px,1fr))]'}`}>{[{ id: '', name: 'Shared' }, ...(p.show.monitors ?? [])].map(m => <button key={m.id} type="button" aria-label={`Open monitor ${m.name}`} onClick={() => p.onOpen(m.id, rows[idx]?.id ?? null)} className="min-w-0 overflow-hidden rounded border-2 border-border text-left hover:border-standby"><div className="bg-muted px-2 py-1 text-xs font-bold">{m.name}</div><MonitorMini rows={rows} idx={idx} monitor={m.id || undefined} nextLabel={p.show.monitorNextLabel ?? 'Scene'} /></button>)}</div>
  </div>;
}
export function MonitorFocus(p: Common & { monitor: string; cueId: string | null; locked: boolean; onMonitor: (id: string) => void; onSelect: (id: string) => void; onChange: (id: string, patch: Partial<Cue>) => void; onClose: () => void }) {
  const rows = useRows(p, true);
  const [cueId, setCueId] = useState(p.cueId);
  const idx = rows.findIndex(r => r.id === cueId);
  const current = rows[idx];
  const find = (cues: Cue[]): Cue | undefined => { for (const c of cues) { if (c.id === current?.id) return c; if (c.type === 'group') { const found = find(c.children); if (found) return found; } } return undefined; };
  const cue = find(p.show.songs.flatMap(s => s.cues));
  const move = (i: number) => { const c = rows[i]; if (c) { setCueId(c.id); p.onSelect(c.id); } };
  return <div role="dialog" aria-label="Monitor preview and editor" className="fixed inset-0 z-[100000] flex flex-col bg-background text-foreground">
    <div className="flex flex-wrap gap-2 border-b border-border p-3"><div role="tablist" aria-label="Stage monitors" className="flex flex-1 flex-wrap gap-1">{[{ id: '', name: 'Shared' }, ...(p.show.monitors ?? [])].map(m => <button role="tab" aria-selected={p.monitor === m.id} key={m.id} className="rounded bg-secondary px-3 py-2" onClick={() => p.onMonitor(m.id)}>{m.name}</button>)}</div><button aria-label="Close monitor preview" className="rounded bg-secondary px-3 py-2" onClick={p.onClose}>✕ All monitors</button></div>
    <div className="grid min-h-0 flex-1 grid-rows-2 lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-1"><section aria-label="Monitor preview" data-testid="monitor-preview" className="min-h-0"><MonitorScreen rows={rows} idx={idx} monitor={p.monitor || undefined} nextLabel={p.show.monitorNextLabel ?? 'Scene'} /></section><section className="flex min-h-0 flex-col gap-3 overflow-auto border-l border-border p-3"><div className="flex items-center gap-2"><button disabled={idx <= 0} className="rounded bg-secondary p-2 disabled:opacity-40" onClick={() => move(idx - 1)}>◀ Previous cue</button><b data-testid="focus-cue" className="min-w-0 flex-1 truncate">{current?.name}</b><button disabled={idx >= rows.length - 1} className="rounded bg-secondary p-2 disabled:opacity-40" onClick={() => move(idx + 1)}>Next cue ▶</button></div>{cue?.type === 'memo' ? <MonitorEditor key={cue.id} cue={cue} show={p.show} readOnly={p.locked} onChange={patch => p.onChange(cue.id, patch)} /> : <p className="text-sm text-muted-foreground">This cue keeps the previous stage text. Select or add a Monitor cue to change stage monitors.</p>}</section></div>
  </div>;
}
