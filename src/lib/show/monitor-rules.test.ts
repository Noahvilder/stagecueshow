import { describe, expect, it } from 'vitest';
import { emptyShow, newCue } from './logic';
import { DEFAULT_VIEW, monitorFields, monitorFrame, monitorViewAt } from './monitors';
import type { MonitorRow } from './monitors';

const row = (id: string, text = '', song = 'Act 1'): MonitorRow => ({ id, name: id, text, song });
describe('concert monitor rules', () => {
  it('only Monitor cues can change stage text or visibility, never operator notes', () => {
    for (const type of ['audio', 'midi', 'dmx', 'wait'] as const) {
      const cue = { ...newCue(type), notes: 'PRIVATE', monitorNotes: { bass: 'OLD PRIVATE' }, monitorView: { '': { blank: true } } };
      expect(monitorFields(cue)).toEqual({ text: '', notes: '', monitorNotes: {}, monitorView: {} });
    }
  });
  it('keeps the previous role text on an empty cue and allows new shared text to replace it', () => {
    const rows = [{ ...row('a', 'Shared'), monitorNotes: { bass: 'Bass only' } }, row('b'), row('c', 'Everyone')];
    expect(monitorFrame(rows, 1, 'bass').body).toBe('Bass only');
    expect(monitorFrame(rows, 2, 'bass').body).toBe('Everyone');
  });
  it('inherits visibility, with role settings taking priority over shared on the same cue', () => {
    const rows = [{ ...row('a'), monitorView: { '': { next: true }, bass: { blank: true } } }, row('b')];
    expect(monitorViewAt(rows, 1, 'bass').blank).toBe(true);
    expect(monitorViewAt(rows, 1, 'keys').next).toBe(true);
    expect(monitorViewAt(rows, 1, 'keys').blank).toBe(false);
  });
  it('never shows next GO even in legacy monitor settings', () => {
    expect(monitorViewAt([{ monitorView: { '': { go: true } } }], 0).go).toBe(false);
  });
  it('Follow Shared uses shared text and checkmarks even after earlier personal text', () => {
    const rows = [
      { ...row('a', 'Shared before'), monitorNotes: { bass: 'Personal before' }, monitorView: { '': { next: true }, bass: { blank: true } } },
      { ...row('b'), monitorView: { bass: { followShared: true } } },
      row('c', 'Updated for everyone'),
    ];
    expect(monitorFrame(rows, 1, 'bass').body).toBe('Shared before');
    expect(monitorFrame(rows, 1, 'bass').view).toMatchObject({ next: true, blank: false });
    expect(monitorFrame(rows, 2, 'bass').body).toBe('Updated for everyone');
  });
  it('allows personal text and checkmarks again when Follow Shared is disabled', () => {
    const rows = [
      { ...row('a', 'Shared'), monitorView: { bass: { followShared: true } } },
      { ...row('b', 'Everyone'), monitorNotes: { bass: 'Bass only' }, monitorView: { bass: { followShared: false, next: false, blank: true } } },
    ];
    expect(monitorFrame(rows, 1, 'bass').body).toBe('Bass only');
    expect(monitorFrame(rows, 1, 'bass').view.blank).toBe(true);
  });
  it('shows the next scene only when enabled and skips cues in the current scene', () => {
    const rows = [row('a'), row('b'), row('c', '', 'Act 2')];
    expect(monitorFrame(rows, 0).next?.song).toBe('Act 2');
    expect(monitorFrame(rows, 0).view.next).toBe(false);
    expect(monitorFrame([{ ...rows[0]!, monitorView: { '': { next: true } } }, ...rows.slice(1)], 0).view.next).toBe(true);
  });
  it('reveals grouped Monitor cues only after their pre-wait', () => {
    const show = emptyShow(); expect(show.songs.length).toBeGreaterThan(0);
    const group = { ...newCue('group'), type: 'group' as const, children: [{ ...newCue('memo'), type: 'memo' as const, text: 'Enter', preWait: 2 }] };
    expect(monitorFields(group, 1).text).toBe(''); expect(monitorFields(group, 2).text).toBe('Enter');
    expect(DEFAULT_VIEW.next).toBe(false);
  });
});
