import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MonitorEditor } from './MonitorEditor';
import { emptyShow, newCue } from '@/lib/show/logic';
import { readDisplay, DISPLAY_DEFAULT } from './MonitorScreen';
afterEach(cleanup);
describe('monitor role editing', () => {
  it('uses this cue shared settings until the role has its own and saves only that role', () => {
    const cue = { ...newCue('memo'), type: 'memo' as const, text: 'All', monitorView: { '': { next: true } } };
    const show = emptyShow(); show.monitors = [{ id: 'bass', name: 'Bass' }];
    show.songs[0]!.cues = [cue]; const change = vi.fn();
    render(<MonitorEditor cue={cue} show={show} onChange={change} />);
    fireEvent.click(screen.getByRole('tab', { name: /^Bass$/ }));
    expect(screen.getByRole('checkbox', { name: 'Next Scene' })).toBeChecked();
    fireEvent.change(screen.getByRole('textbox', { name: 'Stage text for Bass' }), { target: { value: 'Drop D' } });
    expect(change).toHaveBeenCalledWith({ monitorNotes: { bass: 'Drop D' } });
  });
  it('does not offer stage changes for an audio cue', () => {
    render(<MonitorEditor cue={newCue('audio')} show={emptyShow()} onChange={vi.fn()} />);
    expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.queryByRole('checkbox')).toBeNull();
  });
  it('validates per-device display preferences and falls back on damaged storage', () => {
    expect(readDisplay('broken')).toEqual(DISPLAY_DEFAULT);
    expect(readDisplay('null')).toEqual(DISPLAY_DEFAULT);
    expect(readDisplay('{"size":999,"speed":-1,"bg":"invalid"}')).toEqual({ ...DISPLAY_DEFAULT, size: 120 });
  });
});
