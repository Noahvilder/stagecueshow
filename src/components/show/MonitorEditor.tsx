import { useState } from 'react';
import type { Cue, Show } from '@/lib/show/types';
import { monitorBefore, VIEW_PARTS } from '@/lib/show/monitors';
import { TAB_TUNINGS, tabTemplate } from '@/lib/show/tabs';

export function MonitorEditor({ cue, show, onChange, readOnly = false }: { cue: Cue; show: Show; onChange: (p: Partial<Cue>) => void; readOnly?: boolean }) {
  const [role, setRole] = useState('');
  if (cue.type !== 'memo') return <p className="text-sm text-muted-foreground">Stage monitors change only through Monitor cues. Notes on this cue are private to the operator.</p>;
  const roles = [{ id: '', name: 'Shared' }, ...(show.monitors ?? [])];
  const id = roles.some(r => r.id === role) ? role : '';
  const previous = monitorBefore(show, cue.id, id || undefined);
  const sharedPrevious = monitorBefore(show, cue.id);
  const followShared = !!id && cue.monitorView?.[id]?.followShared === true;
  const value = followShared ? cue.text || sharedPrevious.text : id ? cue.monitorNotes?.[id] ?? '' : cue.text;
  const sharedView = { ...sharedPrevious.view, ...cue.monitorView?.[''] };
  const view = followShared ? sharedView : { ...previous.view, ...(cue.monitorView?.[id] ?? cue.monitorView?.['']) };
  const toggleShared = (checked: boolean) => {
    const monitorNotes = { ...cue.monitorNotes };
    delete monitorNotes[id];
    if (!checked) monitorNotes[id] = cue.text || sharedPrevious.text;
    onChange({ monitorNotes, monitorView: { ...cue.monitorView, [id]: checked ? { followShared: true } : { ...sharedView, followShared: false, go: false } } });
  };
  const write = (text: string) => onChange(id ? { monitorNotes: { ...cue.monitorNotes, [id]: text } } : { text });
  const cls = 'rounded border border-input bg-input p-2';
  return <section className="flex min-w-0 flex-col gap-3">
    <div role="tablist" aria-label="Monitor roles" className="flex flex-wrap gap-1">{roles.map(r => <button key={r.id} type="button" role="tab" aria-selected={id === r.id} onClick={() => setRole(r.id)} className={`rounded px-3 py-2 text-sm font-bold ${id === r.id ? 'bg-standby text-standby-foreground' : 'bg-secondary'}`}>{r.name}</button>)}</div>
    {!!id && <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={followShared} disabled={readOnly} onChange={e => toggleShared(e.target.checked)} />Follow Shared</label>}
    <label className={`flex flex-col gap-1 text-sm font-semibold ${followShared ? 'opacity-50' : ''}`}>{id ? `Stage text for ${roles.find(r => r.id === id)?.name}` : 'Shared stage text'}<textarea readOnly={readOnly} disabled={followShared} rows={8} className={`${cls} font-mono`} value={value} placeholder={previous.text || 'No earlier stage text'} onChange={e => write(e.target.value)} /></label>
    <p className="text-xs text-muted-foreground">Empty keeps this monitor's previous text. Shared text updates all roles unless this cue contains their own text. Use [C]lyrics for chords above words.</p>
    {!readOnly && <fieldset disabled={followShared} className={`flex flex-wrap gap-1 ${followShared ? 'opacity-50' : ''}`}><span className="text-xs text-muted-foreground">Insert tab:</span>{Object.entries(TAB_TUNINGS).map(([name, strings]) => <button type="button" key={name} className="rounded bg-secondary px-2 py-1 text-xs" onClick={() => write((value ? value + '\n\n' : '') + tabTemplate(strings))}>{name}</button>)}</fieldset>}
    <fieldset disabled={readOnly || followShared} className={`flex flex-col gap-2 border-t border-border pt-3 ${followShared ? 'opacity-50' : ''}`}><legend className="text-sm font-bold">Visible on this monitor</legend>{VIEW_PARTS.map(part => <label key={part.key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={view[part.key]} onChange={e => onChange({ monitorView: { ...cue.monitorView, [id]: { ...view, [part.key]: e.target.checked, go: false } } })} />{part.key === 'next' ? `Next ${show.monitorNextLabel?.trim() || 'Scene'}` : part.label}</label>)}<p className="text-xs text-muted-foreground">Choices continue until another Monitor cue changes them. GO trigger words never appear on stage monitors.</p></fieldset>
  </section>;
}
