import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { monitorFrame, type MonitorRow } from '@/lib/show/monitors';
import { ChordText } from './ChordText';

export type DisplayPrefs = { size: number; line: number; bg: string; text: string; chord: string; speed: number };
export const DISPLAY_DEFAULT: DisplayPrefs = { size: 40, line: 1.35, bg: '#0b0b0d', text: '#f2f2f2', chord: '#f5c542', speed: 0 };
export function readDisplay(raw: string | null): DisplayPrefs {
  let p: Partial<DisplayPrefs> = {};
  try { p = JSON.parse(raw ?? '{}') ?? {}; } catch { /* defaults */ }
  const num = (v: number | undefined, fallback: number, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
  const color = (v: string | undefined, fallback: string) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  return { size: num(p.size, 40, 16, 120), line: num(p.line, 1.35, 1, 2.5), speed: num(p.speed, 0, 0, 100), bg: color(p.bg, DISPLAY_DEFAULT.bg), text: color(p.text, DISPLAY_DEFAULT.text), chord: color(p.chord, DISPLAY_DEFAULT.chord) };
}
export function MonitorScreen({ rows, idx, monitor, nextLabel = 'Scene', prefs = DISPLAY_DEFAULT, onManualScroll }: { rows: MonitorRow[]; idx: number; monitor?: string | undefined; nextLabel?: string; prefs?: DisplayPrefs; onManualScroll?: () => void }) {
  const frame = monitorFrame(rows, idx, monitor);
  const main = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!screen.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0)
        setScale(Math.min(entry.contentRect.width / 1280, entry.contentRect.height / 720));
    });
    observer.observe(screen.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (main.current) main.current.scrollTop = 0; }, [frame.current?.id, monitor]);
  useEffect(() => {
    if (!prefs.speed || frame.view.blank) return;
    let raf = 0, last = performance.now(), fraction = 0;
    const tick = (now: number) => { fraction += Math.min(now - last, 100) / 1000 * prefs.speed; last = now; const step = Math.floor(fraction); fraction -= step; if (main.current) main.current.scrollTop += step; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [prefs.speed, frame.current?.id, frame.view.blank]);
  const style = { background: frame.view.blank ? '#000000' : prefs.bg, color: prefs.text, '--monitor-text': prefs.text, '--monitor-chord': prefs.chord, fontSize: prefs.size * scale, lineHeight: prefs.line } as CSSProperties;
  return <section ref={screen} data-testid="stage-screen" className="flex h-full min-h-0 w-full flex-col overflow-hidden" style={style}>
    {!frame.view.blank && <>
      {frame.view.header && <header className="shrink-0 border-b border-current/20 px-[0.6em] py-[0.3em] text-[0.7em] font-bold" style={{ color: prefs.chord }}>{frame.current?.song ?? '—'}</header>}
      <div ref={main} data-testid="stage-text" className="min-h-0 flex-1 overflow-auto px-[0.6em] py-[0.4em] [&_.leading-tight]:leading-[inherit]" onWheel={onManualScroll} onTouchStart={onManualScroll} onPointerDown={onManualScroll}>
        {frame.view.text && <ChordText src={frame.body} size="text-[1em]" />}
      </div>
      {frame.view.next && frame.next && <footer className="shrink-0 border-t border-current/20 px-[0.6em] py-[0.3em] text-[0.65em]">Next {nextLabel.trim() || 'Scene'}: <b>{frame.next.song}</b></footer>}
    </>}
  </section>;
}
export function MonitorMini(props: Parameters<typeof MonitorScreen>[0]) {
  const ref = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const resize = new ResizeObserver(entries => { const width = entries[0]?.contentRect.width; if (width && canvas.current) canvas.current.style.transform = `scale(${width / 1280})`; });
    if (ref.current) resize.observe(ref.current);
    return () => resize.disconnect();
  }, []);
  return <div ref={ref} className="relative aspect-video w-full overflow-hidden"><div ref={canvas} className="absolute left-0 top-0 origin-top-left" style={{ width: 1280, height: 720 }}><MonitorScreen {...props} /></div></div>;
}
