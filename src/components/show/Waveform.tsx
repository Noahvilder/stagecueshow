import { useEffect, useRef, useState } from "react";
import { trimSpan } from "@/lib/show/logic";
import { addMarker, cutPoints } from "@/lib/show/slice";
import { useTrApp } from "@/lib/show/appI18n";

/** Waveform with draggable start/end trim markers and cut marks that split the cue into pieces. */
export function Waveform(props: {
  load: () => Promise<AudioBuffer>;
  fileKey: string;
  startTime: number;
  endTime: number;
  markers: number[];
  onChange: (p: { startTime?: number; endTime?: number; markers?: number[] }) => void;
  /** Split the cue at its cut marks; absent hides cutting. */
  onSlice?: (fileSeconds: number) => void;
}) {
  const tr = useTrApp();
  const [buf, setBuf] = useState<AudioBuffer | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const peaks = useRef<Float32Array | null>(null);

  useEffect(() => {
    let dead = false;
    setBuf(null); setErr(null);
    props.load().then((b) => {
      if (dead) return;
      const N = 600, d = b.getChannelData(0), step = Math.max(1, Math.floor(d.length / N));
      const p = new Float32Array(N);
      for (let i = 0; i < N; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step && j < d.length; j += 4) m = Math.max(m, Math.abs(d[j]!)); p[i] = m; }
      peaks.current = p;
      setBuf(b);
    }).catch((e) => !dead && setErr((e as Error).message));
    return () => { dead = true; };
  }, [props.fileKey]);

  const dur = buf?.duration ?? 0;
  const span = trimSpan(dur, props.startTime, props.endTime);
  const markers = props.markers;
  const cuts = cutPoints(markers, dur, props.startTime, props.endTime);
  const markerKey = markers.join(",");

  useEffect(() => {
    const c = cv.current, p = peaks.current;
    if (!c || !p || !dur) return;
    const w = (c.width = c.clientWidth * devicePixelRatio), h = (c.height = c.clientHeight * devicePixelRatio);
    const g = c.getContext("2d")!;
    const css = getComputedStyle(c);
    const on = css.getPropertyValue("--go").trim() || "lime", off = css.getPropertyValue("--muted-foreground").trim() || "gray", mk = css.getPropertyValue("--standby").trim() || "orange";
    const cut = css.getPropertyValue("--foreground").trim() || "white";
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < p.length; i++) {
      const t = (i / p.length) * dur, x = (i / p.length) * w, bh = Math.max(1, p[i]! * h * 0.95);
      g.fillStyle = t >= span.start && t <= span.end ? on : off;
      g.globalAlpha = t >= span.start && t <= span.end ? 1 : 0.35;
      g.fillRect(x, (h - bh) / 2, Math.max(1, w / p.length - 0.5), bh);
    }
    g.globalAlpha = 1; g.fillStyle = mk;
    for (const t of [span.start, span.end]) g.fillRect((t / dur) * w - devicePixelRatio, 0, 2 * devicePixelRatio, h);
    g.strokeStyle = cut; g.lineWidth = 2 * devicePixelRatio; g.setLineDash([4 * devicePixelRatio, 3 * devicePixelRatio]);
    for (const t of markers) { const x = (t / dur) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.setLineDash([]);
  }, [buf, span.start, span.end, dur, markerKey]);

  const drag = (e: React.PointerEvent) => {
    if (!dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tAt = (x: number) => Math.max(0, Math.min(dur, ((x - r.left) / r.width) * dur));
    const t0 = tAt(e.clientX);
    if (adding) { props.onChange({ markers: addMarker(markers, t0) }); return; }
    // Grab whichever handle is nearest: a cut mark, or the start/end trim.
    let mi = -1, md = Infinity;
    markers.forEach((m, i) => { const d = Math.abs(m - t0); if (d < md) { md = d; mi = i; } });
    const trimDist = Math.min(Math.abs(t0 - span.start), Math.abs(t0 - span.end));
    const which = mi >= 0 && md <= trimDist ? "cut" : Math.abs(t0 - span.start) < Math.abs(t0 - span.end) ? "start" : "end";
    const rest = markers.filter((_, i) => i !== mi);
    const apply = (t: number) => {
      const v = Math.round(t * 100) / 100;
      if (which === "cut") props.onChange({ markers: [...rest, v].sort((a, b) => a - b) });
      else if (which === "start") props.onChange({ startTime: Math.min(v, span.end - 0.05) });
      else props.onChange({ endTime: v >= dur - 0.01 ? 0 : Math.max(v, span.start + 0.05) });
    };
    if (which !== "cut") apply(t0);
    const mv = (ev: PointerEvent) => apply(tAt(ev.clientX));
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  };

  if (err) return <div className="text-xs text-destructive">{err}</div>;
  if (!buf) return <div className="h-20 animate-pulse rounded bg-muted" />;
  const chip = "rounded border border-border px-2 py-1 text-xs";
  return (
    <div className="flex flex-col gap-1">
      <canvas ref={cv} onPointerDown={drag} className={`h-20 w-full touch-none rounded bg-muted ${adding ? "cursor-crosshair ring-3 ring-ring" : "cursor-ew-resize"}`} aria-label={tr("Lydkurve – træk markørerne for at trimme")} />
      <div className="flex justify-between font-mono text-xs text-muted-foreground">
        <span>{tr("Start")} {span.start.toFixed(2)}s</span><span>{tr("Længde")} {span.len.toFixed(2)}s</span><span>{tr("Slut")} {span.end.toFixed(2)}s / {dur.toFixed(2)}s</span>
      </div>
      {props.onSlice && (
        <div className="mt-1 flex flex-col gap-2 border-t border-border pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={adding} className={`${chip} font-semibold ${adding ? "bg-primary text-primary-foreground" : "bg-background"}`} onClick={() => setAdding((a) => !a)}>
              ✂ {tr(adding ? "Færdig med klippemærker" : "Sæt klippemærker")}
            </button>
            {adding && <span className="text-xs text-muted-foreground">{tr("Tryk på lydkurven, hvor der skal klippes")}</span>}
          </div>
          {markers.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {markers.map((m, i) => (
                <button key={`${m}-${i}`} type="button" className={`${chip} font-mono ${cuts.includes(m) ? "bg-background" : "bg-muted text-muted-foreground line-through"}`} aria-label={`${tr("Fjern klippemærke")} ${m.toFixed(2)}s`} onClick={() => props.onChange({ markers: markers.filter((_, j) => j !== i) })}>
                  {m.toFixed(2)}s ✕
                </button>
              ))}
            </div>
          )}
          {cuts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={`${chip} bg-primary font-semibold text-primary-foreground`} onClick={() => { setAdding(false); props.onSlice?.(dur); }}>
                ✂ {tr("Klip til")} {cuts.length + 1} {tr("cues")}
              </button>
              <span className="text-xs text-muted-foreground">{tr("Lydfilen ændres ikke; hver del bliver sit eget cue")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
