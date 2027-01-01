import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Engine } from './engine';
import { defaultLfo, lfoOf, lfoValue, LFO_SHAPES } from './lfo';
import { newCue, newMidiMsg, parseShow, emptyShow } from './logic';
import type { Cue, MidiMsg } from './types';

describe('CC LFO values', () => {
  it('starts sine and triangle at minimum, reaches maximum halfway, then returns', () => {
    for (const shape of ['sine', 'triangle'] as const) {
      const l = { ...defaultLfo(), shape, min: 20, max: 100, period: 2 };
      expect([0, 1, 2].map(t => lfoValue(l, t))).toEqual([20, 100, 20]);
    }
  });
  it('supports both saw directions, square and one random value per cycle', () => {
    expect(lfoValue({ ...defaultLfo(), shape: 'sawUp' }, 0)).toBe(0);
    expect(lfoValue({ ...defaultLfo(), shape: 'sawDown' }, 0)).toBe(127);
    expect([0, 1].map(t => lfoValue({ ...defaultLfo(), shape: 'square' }, t))).toEqual([127, 0]);
    const random = { ...defaultLfo(), shape: 'random' as const };
    expect(lfoValue(random, 0)).toBe(lfoValue(random, 1.9));
    expect(lfoValue(random, 2)).not.toBe(lfoValue(random, 0));
  });
  it('clamps imported values and supports inverted minimum/maximum', () => {
    expect(lfoOf({ lfo: { ...defaultLfo(), min: -2, max: 200, period: 0, duration: -1 } })).toEqual({ ...defaultLfo(), period: .05 });
    for (const { shape } of LFO_SHAPES) for (let t = 0; t < 5; t += .03) {
      const v = lfoValue({ ...defaultLfo(), shape, min: 120, max: 10 }, t);
      expect(v).toBeGreaterThanOrEqual(10); expect(v).toBeLessThanOrEqual(120); expect(Number.isInteger(v)).toBe(true);
    }
  });
  it('keeps LFO settings in an existing MIDI cue through show import', () => {
    const show = emptyShow();
    show.songs[0]!.cues = [{ ...newCue('midi'), type: 'midi', messages: [{ ...newMidiMsg(), kind: 'lfo', lfo: defaultLfo() }] }];
    const cue = parseShow(JSON.stringify(show)).songs[0]!.cues[0]!;
    expect(cue.type === 'midi' && cue.messages[0]?.lfo).toEqual(defaultLfo());
  });
});

describe('CC LFO transport safety', () => {
  let engine: Engine;
  let out: { name: string; state: string; send: ReturnType<typeof vi.fn> };
  const message = (patch: Partial<MidiMsg> = {}): MidiMsg => ({ ...newMidiMsg(), id: 'm', port: 'Test MIDI', channel: 3, data1: 74, kind: 'lfo', lfo: { ...defaultLfo(), period: 1 }, ...patch });
  const cue = (): Cue => ({ ...newCue('midi'), type: 'midi', id: 'lfo-cue', messages: [message()] });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    engine = new Engine(); out = { name: 'Test MIDI', state: 'connected', send: vi.fn() };
    engine.midi = { outputs: new Map([['test', out]]) } as unknown as MIDIAccess;
  });
  afterEach(() => { engine.panic(0); vi.useRealTimers(); });
  it('sends CC on the chosen channel and controller with at most 40 timer updates per second', async () => {
    await engine.execute(cue()); await vi.advanceTimersByTimeAsync(1000);
    expect(out.send.mock.calls.length).toBeLessThanOrEqual(41); // one initial value + forty ticks
    expect(out.send.mock.calls.length).toBeGreaterThan(20);
    for (const [bytes] of out.send.mock.calls) expect(bytes.slice(0, 2)).toEqual([0xb2, 74]);
  });
  it('skips identical values and ends at a fixed duration', async () => {
    engine.sendMidi(message({ lfo: { ...defaultLfo(), min: 42, max: 42, duration: .1 } }), 'lfo-cue');
    await vi.advanceTimersByTimeAsync(1000);
    expect(out.send).toHaveBeenCalledTimes(1); expect(engine.snapshot()).toEqual([]);
  });
  it.each(['target', 'all', 'button', 'panic'] as const)('stops immediately using %s', async stop => {
    await engine.execute(cue()); await vi.advanceTimersByTimeAsync(100);
    if (stop === 'target' || stop === 'all') await engine.execute({ ...newCue('stop'), type: 'stop', duration: 0, target: stop === 'all' ? 'all' : 'lfo-cue' });
    else if (stop === 'button') engine.stopCue('lfo-cue'); else engine.panic(2);
    const calls = out.send.mock.calls.length; await vi.advanceTimersByTimeAsync(2000);
    expect(out.send).toHaveBeenCalledTimes(calls); expect(engine.snapshot().filter(r => r.type === 'midi')).toEqual([]);
  });
  it('does not double a timer when the same cue is restarted', async () => {
    await engine.execute(cue()); await engine.execute(cue());
    expect(engine.snapshot().filter(r => r.type === 'midi')).toHaveLength(1);
    const calls = out.send.mock.calls.length; await vi.advanceTimersByTimeAsync(1000);
    expect(out.send.mock.calls.length - calls).toBeLessThanOrEqual(40);
  });
  it('stops a held value when its port disconnects and reports one error', async () => {
    const errors = vi.fn(); engine.onError = errors;
    engine.sendMidi(message({ lfo: { ...defaultLfo(), min: 42, max: 42 } }), 'lfo-cue');
    out.state = 'disconnected'; await vi.advanceTimersByTimeAsync(1000);
    expect(errors).toHaveBeenCalledTimes(1); expect(engine.snapshot()).toEqual([]);
  });
  it('never transmits from a shadow backup PC', async () => {
    engine.shadow = true; await engine.execute(cue()); await vi.advanceTimersByTimeAsync(1000);
    expect(out.send).not.toHaveBeenCalled(); expect(engine.snapshot()).toEqual([]);
  });
  it.each(['duration', 'target', 'all', 'button', 'panic'] as const)('sends the chosen end value once at %s', async stop => {
    engine.sendMidi(message({ lfo: { ...defaultLfo(), endValue: 64, duration: stop === 'duration' ? .1 : 0 } }), 'lfo-cue');
    await vi.advanceTimersByTimeAsync(100);
    if (stop === 'target' || stop === 'all') await engine.execute({ ...newCue('stop'), type: 'stop', duration: 0, target: stop === 'all' ? 'all' : 'lfo-cue' });
    else if (stop === 'button') engine.stopCue('lfo-cue');
    else if (stop === 'panic') engine.panic(0);
    expect(out.send).toHaveBeenLastCalledWith([0xb2, 74, 64]);
    const calls = out.send.mock.calls.length;
    await vi.advanceTimersByTimeAsync(2000);
    engine.stopCue('lfo-cue');
    expect(out.send).toHaveBeenCalledTimes(calls);
  });
  it('stops an LFO child when its playlist is stopped', async () => {
    await engine.execute({ ...newCue('group'), type: 'group', id: 'group', mode: 'sequence', children: [cue()] });
    await vi.advanceTimersByTimeAsync(100); engine.stopCue('group');
    const calls = out.send.mock.calls.length; await vi.advanceTimersByTimeAsync(1000);
    expect(out.send).toHaveBeenCalledTimes(calls);
  });
});
