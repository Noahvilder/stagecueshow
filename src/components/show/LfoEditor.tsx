import type { MidiLfo, MidiMsg } from '@/lib/show/types';
import { LFO_HZ, LFO_SHAPES, lfoOf } from '@/lib/show/lfo';
import { NumericInput } from './NumericInput';

export function LfoEditor({ message, onChange }: { message: MidiMsg; onChange: (p: Partial<MidiMsg>) => void }) {
  if (message.kind !== 'lfo') return null;
  const l = lfoOf(message);
  const set = (p: Partial<MidiLfo>) => onChange({ lfo: lfoOf({ lfo: { ...l, ...p } }) });
  const field = 'min-w-0 rounded border border-input bg-input p-2';
  return <fieldset className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
    <legend className="text-sm font-bold">CC LFO</legend>
    <label className="col-span-2 flex flex-col gap-1 text-xs">Waveform<select className={field} value={l.shape} onChange={e => set({ shape: e.target.value as MidiLfo['shape'] })}>{LFO_SHAPES.map(s => <option key={s.shape} value={s.shape}>{s.label}</option>)}</select></label>
    {([['min', 'Minimum', 0, 127, 1], ['max', 'Maximum', 0, 127, 1], ['period', 'Cycle time (seconds)', .05, 3600, .05], ['duration', 'Duration (seconds, 0 = until stopped)', 0, 86400, .1]] as const).map(([key, label, min, max, step]) => <label key={key} className="flex min-w-0 flex-col gap-1 text-xs">{label}<NumericInput className={field} type="number" min={min} max={max} step={step} value={l[key]} onChange={e => set({ [key]: Number(e.target.value) })} /></label>)}
    <p className="col-span-2 text-xs text-muted-foreground">{(1 / l.period).toFixed(2)} Hz · Up to {LFO_HZ} updates/second; unchanged values are skipped. Stops with Stop cue, Stop all or Panic. The receiver keeps the last value.</p>
    <p className="col-span-2 text-xs text-muted-foreground">Start LFO sends live MIDI, including when trying this message. Use Stop all to end a preview. Changing scene does not stop a running LFO; add a Stop cue or set a duration.{l.duration === 0 ? ' With duration 0, After end cannot advance automatically because the LFO has no end.' : ''}</p>
  </fieldset>;
}
