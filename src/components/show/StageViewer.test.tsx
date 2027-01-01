import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StageViewer } from './StageViewer';
import type { RemoteState } from '@/lib/show/remote';
const peer = vi.hoisted(() => ({ handlers: {} as Record<string, (data: unknown) => void>, send: vi.fn() }));
vi.mock('peerjs', () => ({ Peer: class {
  disconnected = false;
  on(event: string, cb: () => void) { if (event === 'open') queueMicrotask(cb); }
  connect() { return { open: true, send: peer.send, close() {}, on(event: string, cb: (data: unknown) => void) { peer.handlers[event] = cb; if (event === 'open') queueMicrotask(() => cb(null)); } }; }
  destroy() {} reconnect() {}
} }));
vi.mock('@/lib/track', () => ({ trackFeature: vi.fn() }));
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });
const snapshot = (): RemoteState => ({ showName: 'Concert', standbyId: 'next', currentId: 'now', running: [], monitorNextLabel: 'Act', monitors: [{ id: 'bass', name: 'Bass' }], songs: [
  { id: 'opening', name: 'Opening', cues: [{ id: 'text', name: 'Monitor', type: 'memo', color: '', notes: '', text: 'Shared', monitorNotes: { bass: '[Dm]Bass stage notes' }, monitorView: { '': { next: true } } }, { id: 'now', name: 'Audio', type: 'audio', color: '', notes: '', stikord: 'PRIVATE GO' }] },
  { id: 'finale', name: 'Finale', cues: [{ id: 'next', name: 'Finale', type: 'memo', color: '', notes: '', text: 'Finale' }] },
] });
describe('internet stage monitor', () => {
  it('receives role text, keeps controls hidden, never shows GO and uses the shared next label', async () => {
    render(<StageViewer initialCode="ABCDEFGHJKMN" initialMonitor="bass" />);
    await waitFor(() => expect(peer.handlers['data']).toBeTypeOf('function'));
    peer.handlers['data']!({ t: 'state', s: snapshot() });
    expect(await screen.findByText('Bass stage notes')).toBeVisible();
    expect(screen.getByText('Next Act:', { exact: false })).toBeVisible();
    expect(screen.queryByText('PRIVATE GO')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(peer.send).toHaveBeenCalledWith({ t: 'viewerRole', monitor: 'bass' });
    fireEvent.click(screen.getByRole('button', { name: 'Monitor menu' }));
    expect(screen.getByRole('dialog', { name: 'Monitor display settings' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /transpose/i })).toBeNull();
    fireEvent.change(screen.getByRole('slider', { name: 'Text size' }), { target: { value: '64' } });
    expect(JSON.parse(localStorage.getItem('stagecue.monitor.display')!).size).toBe(64);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Autoscroll' }));
    fireEvent.wheel(screen.getByTestId('stage-text'));
    expect(JSON.parse(localStorage.getItem('stagecue.monitor.display')!).speed).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Close monitor menu' }));
    const next = snapshot(); next.songs[0]!.cues[1]!.monitorView = { bass: { blank: true } };
    peer.handlers['data']!({ t: 'state', s: next });
    await waitFor(() => expect(screen.queryByText('Bass stage notes')).toBeNull());
  });
});
