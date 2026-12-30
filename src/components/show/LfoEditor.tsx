import type { MidiLfo, MidiMsg } from '@/lib/show/types';
import { LFO_HZ, LFO_SHAPES, lfoOf } from '@/lib/show/lfo';
import { NumericInput } from './NumericInput';

export function LfoEditor({ message, onChange }: { message: MidiMsg; onChange: (p: Partial<MidiMsg>) => void }) {
  if (message.kind !== 'lfo') return null;
  const l = lfoOf(message);
  const set = (p: Partial<MidiLfo>) => {
    const next = { ...l, ...p };
    if ("endValue" in p && p.endValue === undefined) delete next.endValue;
    onChange({ lfo: lfoOf({ lfo: next }) });
  };
  const field = 'min-w-0 rounded border border-input bg-input p-2';
  return <fieldset className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
    <legend className="text-sm font-bold">CC LFO</legend>
    <label className="col-span-2 flex flex-col gap-1 text-xs">Waveform<select className={field} value={l.shape} onChange={e => set({ shape: e.target.value as MidiLfo['shape'] })}>{LFO_SHAPES.map(s => <option key={s.shape} value={s.shape}>{s.label}</option>)}</select></label>
    {([['min', 'Minimum', 0, 127, 1], ['max', 'Maximum', 0, 127, 1], ['period', 'Cycle time (seconds)', .05, 3600, .05], ['duration', 'Duration (seconds, 0 = until stopped)', 0, 86400, .1]] as const).map(([key, label, min, max, step]) => <label key={key} className="flex min-w-0 flex-col gap-1 text-xs">{label}<NumericInput className={field} type="number" min={min} max={max} step={step} value={l[key]} onChange={e => set({ [key]: Number(e.target.value) })} /></label>)}
    <label className={`flex min-w-0 flex-col gap-1 text-xs ${l.endValue === undefined ? 'col-span-2' : ''}`}>When stopped<select className={field} value={l.endValue === undefined ? 'keep' : 'value'} onChange={e => onChange({ lfo: e.target.value === 'keep' ? lfoOf({ lfo: { shape: l.shape, min: l.min, max: l.max, period: l.period, duration: l.duration } }) : lfoOf({ lfo: { ...l, endValue: l.endValue ?? 64 } }) })}><option value="keep">Keep last value</option><option value="value">Send end value</option></select></label>
    {l.endValue !== undefined && <label className="flex min-w-0 flex-col gap-1 text-xs">End value (64 = center)<NumericInput className={field} type="number" min={0} max={127} step={1} value={l.endValue} onChange={e => set({ endValue: Number(e.target.value) })} /></label>}
    <p className="col-span-2 text-xs text-muted-foreground">{(1 / l.period).toFixed(2)} Hz · Up to {LFO_HZ} updates/second; unchanged values are skipped. Stops with Stop cue, Stop all or Panic. {l.endValue === undefined ? 'The receiver keeps the last value.' : `Sends ${l.endValue} when finished or stopped.`}</p>
    <p className="col-span-2 text-xs text-muted-foreground">Start LFO sends live MIDI, including when trying this message. Use Stop all to end a preview. Changing scene does not stop a running LFO; add a Stop cue or set a duration.{l.duration === 0 ? ' With duration 0, After end cannot advance automatically because the LFO has no end.' : ''}</p>
  </fieldset>;
}
