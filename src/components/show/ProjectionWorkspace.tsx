import { useEffect, useRef, useState } from "react";
import { Grid3X3, Monitor, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppLang } from "@/lib/show/appI18n";
import { defaultScreen, normalizeProjection, paintProjection, pixelPatchErrors, projectPoint, projectionMatrix, unit, validCorners, type Corners, type Point, type ProjectionMask, type ProjectionScreen, type ProjectionSettings, type PixelStrip } from "@/lib/show/projection";
import { dmxSplit, universeCount } from "@/lib/show/dmx";
import type { Engine } from "@/lib/show/engine";
import type { Show } from "@/lib/show/types";
import { isDesktop } from "@/lib/desktop";

const input = "w-full min-w-0 rounded border border-input bg-background px-2 py-1.5 text-sm tabular-nums";
type View = { x: number; y: number; z: number };
type Drag = { kind: "corner" | "stripStart" | "stripEnd"; id: number | string } | { kind: "pan"; start: Point; view: View };
const uid = () => crypto.randomUUID();

export function ProjectionWorkspace({ show, engine, locked, onChange, onGo, onStop, onClose }: {
  show: Show; engine: Engine; locked: boolean; onChange: (settings: ProjectionSettings) => void;
  onGo: () => void; onStop: () => void; onClose: () => void;
}) {
  const lang = useAppLang();
  const t = (da: string, en: string) => lang === "da" ? da : en;
  const [screen, setScreen] = useState<1 | 2>(1);
  const [tab, setTab] = useState<"corners" | "masks" | "blend" | "pixels">("corners");
  const [selection, setSelection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view); viewRef.current = view;
  const svg = useRef<SVGSVGElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const [, refresh] = useState(0);
  const projection = normalizeProjection(show.projection), settings = projection.screens[screen - 1]!;
  const visual = engine.visuals[screen - 1]!;
  const mask = settings.masks.find((m) => m.id === selection), strip = settings.strips.find((p) => p.id === selection);
  const patchErrors = pixelPatchErrors(projection, show.dmx);
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const coordinate = (clientX: number, clientY: number): Point => {
    const el = svg.current, matrix = el?.getScreenCTM();
    if (!el || !matrix) return { x: 0, y: 0 };
    const point = el.createSVGPoint(); point.x = clientX; point.y = clientY;
    return point.matrixTransform(matrix.inverse());
  };
  const zoomAt = (point: Point, next: number) => setView((v) => {
    const z = Math.max(0.5, Math.min(6, next)), ratio = z / v.z;
    return { z, x: point.x - (point.x - v.x) * ratio, y: point.y - (point.y - v.y) * ratio };
  });
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      zoomAt(coordinate(event.clientX, event.clientY), viewRef.current.z * Math.exp(-dy * 0.0015));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  useEffect(() => {
    const draw = () => {
      const ctx = canvas.current?.getContext("2d");
      if (ctx && !visual.preview(ctx)) paintProjection(ctx, settingsRef.current, null, true);
      refresh((n) => (n + 1) % 100000);
    };
    draw(); const timer = setInterval(draw, 100);
    return () => clearInterval(timer);
  }, [visual]);
  const save = (next: ProjectionScreen) => {
    if (locked) return;
    const screens: [ProjectionScreen, ProjectionScreen] = [...projection.screens];
    screens[screen - 1] = next; onChange({ screens });
  };
  const action = (fn: () => void) => { try { fn(); setError(null); refresh((n) => n + 1); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };
  const setCorner = (i: number, point: Point) => {
    const corners = settings.corners.map((p, j) => j === i ? { x: unit(point.x), y: unit(point.y) } : p) as Corners;
    if (!validCorners(corners)) { setError(t("Hjørnerne må ikke krydse eller folde billedet.", "Corners cannot cross or fold the image.")); return; }
    setError(null); save({ ...settings, corners });
  };
  const editMask = (patch: Partial<ProjectionMask>) => save({ ...settings, masks: settings.masks.map((m) => m.id === selection ? { ...m, ...patch } : m) });
  const editStrip = (patch: Partial<PixelStrip>) => save({ ...settings, strips: settings.strips.map((p) => p.id === selection ? { ...p, ...patch } : p) });
  const field = (label: string, value: number, change: (n: number) => void, min = 0, max = 100, step = 0.1) => <label className="block space-y-1 text-xs font-semibold">{label}<input aria-label={label} className={input} type="number" min={min} max={max} step={step} value={Math.round(value * 1000) / 1000} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) change(Math.max(min, Math.min(max, n))); }} /></label>;
  const pointInput = (prefix: string, p: Point, change: (p: Point) => void) => <div className="grid grid-cols-2 gap-2">{field(`${prefix} X (%)`, p.x * 100, (x) => change({ ...p, x: x / 100 }))}{field(`${prefix} Y (%)`, p.y * 100, (y) => change({ ...p, y: y / 100 }))}</div>;
  const startDrag = (e: React.PointerEvent<SVGElement>, d: Drag) => { if (locked) return; e.stopPropagation(); drag.current = d; svg.current?.setPointerCapture(e.pointerId); };
  const handle = (p: Point, label: string, d: Drag, move: (p: Point) => void) => <circle key={label} role="button" tabIndex={locked ? -1 : 0} aria-label={label} aria-disabled={locked} cx={p.x * 960} cy={p.y * 540} r={8 / view.z} fill="var(--primary)" stroke="var(--primary-foreground)" strokeWidth={2 / view.z} className="cursor-move focus:outline-2 focus:outline-primary" onPointerDown={(e) => startDrag(e, d)} onKeyDown={(e) => {
    if (!e.key.startsWith("Arrow") || locked) return;
    e.preventDefault(); e.stopPropagation(); const step = e.shiftKey ? 0.01 : 0.001;
    move({ x: p.x + (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0), y: p.y + (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0) });
  }} />;
  const labels = [t("Øverst venstre", "Top left"), t("Øverst højre", "Top right"), t("Nederst højre", "Bottom right"), t("Nederst venstre", "Bottom left")];
  return <section role="dialog" aria-modal="true" aria-label={t("Projektion & mapping", "Projection & mapping")} className="fixed inset-0 z-[180] flex flex-col bg-background text-foreground">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-3">
      <Monitor className="text-primary" /><h2 className="mr-auto text-lg font-bold">{t("Projektion & mapping", "Projection & mapping")}</h2>
      <Button variant="outline" onClick={onGo}>GO</Button><Button variant="destructive" onClick={onStop}>{t("Stop alt", "Stop all")}</Button>
      <Button variant="ghost" size="icon" aria-label={t("Luk mapping", "Close mapping")} onClick={onClose}><X /></Button>
    </header>
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
      {([1, 2] as const).map((n) => <Button key={n} size="sm" variant={screen === n ? "default" : "outline"} aria-pressed={screen === n} onClick={() => { setScreen(n); setSelection(null); setError(null); }}>{t("Skærm", "Display")} {n}</Button>)}
      <span className="mr-auto text-xs text-muted-foreground">{visual.isOpen() ? t("Udgang åben", "Output open") : t("Kun forhåndsvisning · udgang lukket", "Preview only · output closed")}</span>
      <Button variant="outline" size="sm" onClick={() => action(() => engine.openVisual(screen))}><Monitor />{t("Åbn skærm", "Open display")}</Button>
      <Button variant={visual.testPattern ? "default" : "outline"} size="sm" aria-pressed={visual.testPattern} disabled={!visual.isOpen()} onClick={() => action(() => visual.setTestPattern(!visual.testPattern))}><Grid3X3 />{t("Testgitter", "Test grid")}</Button>
    </div>
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <main className="relative flex min-h-[280px] min-w-0 flex-1 flex-col overflow-hidden bg-secondary/30">
        <div className="flex items-center gap-1 px-3 py-2"><Button size="icon" variant="ghost" aria-label={t("Zoom ud", "Zoom out")} onClick={() => zoomAt({ x: 480, y: 270 }, view.z / 1.2)}><ZoomOut /></Button><span className="w-14 text-center font-mono text-xs">{Math.round(view.z * 100)}%</span><Button size="icon" variant="ghost" aria-label={t("Zoom ind", "Zoom in")} onClick={() => zoomAt({ x: 480, y: 270 }, view.z * 1.2)}><ZoomIn /></Button><Button size="sm" variant="ghost" onClick={() => setView({ x: 0, y: 0, z: 1 })}>{t("Tilpas visning", "Fit view")}</Button></div>
        <svg ref={svg} viewBox="-32 -32 1024 604" aria-label={t("Projektionsflade", "Projection surface")} className="min-h-0 w-full flex-1 touch-none select-none" onPointerDown={(e) => {
          const p = coordinate(e.clientX, e.clientY); pointers.current.set(e.pointerId, p); svg.current?.setPointerCapture(e.pointerId);
          drag.current = { kind: "pan", start: p, view: viewRef.current };
        }} onPointerMove={(e) => {
          const p = coordinate(e.clientX, e.clientY), previous = pointers.current.get(e.pointerId);
          if (previous) {
            if (pointers.current.size === 2) {
              const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
              if (other) { const before = Math.hypot(previous.x - other.x, previous.y - other.y), after = Math.hypot(p.x - other.x, p.y - other.y); if (before > 0) zoomAt({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }, viewRef.current.z * after / before); }
              pointers.current.set(e.pointerId, p); return;
            }
            pointers.current.set(e.pointerId, p);
          }
          const d = drag.current; if (!d) return;
          if (d.kind === "pan") { setView({ ...d.view, x: d.view.x + p.x - d.start.x, y: d.view.y + p.y - d.start.y }); return; }
          const v = viewRef.current, normalized = { x: unit((p.x - v.x) / v.z / 960), y: unit((p.y - v.y) / v.z / 540) };
          if (d.kind === "corner") setCorner(Number(d.id), normalized);
          else save({ ...settings, strips: settings.strips.map((s) => s.id === d.id ? { ...s, [d.kind === "stripStart" ? "start" : "end"]: normalized } : s) });
        }} onPointerUp={(e) => { pointers.current.delete(e.pointerId); drag.current = null; svg.current?.releasePointerCapture(e.pointerId); }} onPointerCancel={(e) => { pointers.current.delete(e.pointerId); drag.current = null; }}>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
            <rect width="960" height="540" fill="var(--projection)" stroke="var(--border)" />
            <foreignObject width="960" height="540" overflow="visible" pointerEvents="none"><canvas ref={canvas} width="960" height="540" aria-label={t("Forhåndsvisning af projektion", "Projection preview")} style={{ width: "100%", height: "100%", transformOrigin: "0 0", transform: projectionMatrix(settings.corners, 960, 540) }} /></foreignObject>
            <polygon points={settings.corners.map((p) => `${p.x * 960},${p.y * 540}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={1.5 / view.z} />
            {tab === "corners" && settings.corners.map((p, i) => handle(p, labels[i]!, { kind: "corner", id: i }, (next) => setCorner(i, next)))}
            {tab === "pixels" && settings.strips.map((s) => <g key={s.id} onClick={() => setSelection(s.id)}>
              <line x1={projectPoint(settings.corners, s.start).x * 960} y1={projectPoint(settings.corners, s.start).y * 540} x2={projectPoint(settings.corners, s.end).x * 960} y2={projectPoint(settings.corners, s.end).y * 540} stroke="var(--primary)" strokeWidth={s.id === selection ? 5 : 2} />
              {/* Endpoint controls use source coordinates; numeric fields remain exact under perspective. */}
              {s.id === selection && <>{handle(s.start, t("LED start", "LED start"), { kind: "stripStart", id: s.id }, (start) => editStrip({ start }))}{handle(s.end, t("LED slut", "LED end"), { kind: "stripEnd", id: s.id }, (end) => editStrip({ end }))}</>}
            </g>)}
          </g>
        </svg>
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{t("Træk hjørner · piletaster finjusterer · Shift = større trin · rul/pinch for zoom · træk baggrunden for at flytte", "Drag corners · arrow keys fine-tune · Shift = larger steps · scroll/pinch to zoom · drag background to pan")}</p>
      </main>
      <aside className="max-h-[50vh] w-full overflow-auto border-t border-border bg-card lg:max-h-none lg:w-80 lg:shrink-0 lg:border-t-0 lg:border-l">
        <nav className="grid grid-cols-2 gap-1 border-b border-border p-2" aria-label={t("Mappingfaner", "Mapping tabs")}>{([['corners', t('Hjørner', 'Corners')], ['masks', t('Masker', 'Masks')], ['blend', t('Bløde kanter', 'Edge blend')], ['pixels', t('Video til DMX', 'Video to DMX')]] as const).map(([key, title]) => <Button key={key} variant={tab === key ? "default" : "ghost"} size="sm" aria-pressed={tab === key} onClick={() => { setTab(key); setSelection(null); }}>{title}</Button>)}</nav>
        {error && <p role="alert" className="border-b border-border p-3 text-sm text-destructive">{error}</p>}
        {locked && <p className="p-3 text-xs text-muted-foreground">{t("Showet er låst. Tilretning kan ikke ændres.", "Show is locked. Mapping cannot be changed.")}</p>}
        <fieldset disabled={locked} className="space-y-4 p-4 disabled:opacity-60">
          {tab === "corners" && <><p className="text-sm text-muted-foreground">{t("Tilpas de fire hjørner til væggen eller kulissen. Dobbelklik i udgangsvinduet for fuldskærm.", "Fit four corners to the wall or scenery. Double-click the output window for fullscreen.")}</p>{settings.corners.map((p, i) => <div key={i} className="space-y-2 border-b border-border pb-3"><h3 className="text-sm font-semibold">{labels[i]}</h3>{pointInput(labels[i]!, p, (next) => setCorner(i, next))}</div>)}<Button variant="outline" size="sm" onClick={() => save({ ...settings, corners: defaultScreen().corners })}><RotateCcw />{t("Nulstil hjørner", "Reset corners")}</Button></>}
          {tab === "masks" && <><p className="text-sm text-muted-foreground">{t("Sorte områder blokerer billedet før hjørnetilretning.", "Black areas block the image before corner mapping.")}</p><div className="flex gap-2">{(["rect", "ellipse"] as const).map((shape) => <Button key={shape} size="sm" variant="outline" disabled={settings.masks.length >= 32} onClick={() => { const m: ProjectionMask = { id: uid(), shape, x: 0.25, y: 0.25, w: 0.25, h: 0.25 }; save({ ...settings, masks: [...settings.masks, m] }); setSelection(m.id); }}>{shape === "rect" ? t("+ Firkant", "+ Rectangle") : t("+ Oval", "+ Oval")}</Button>)}</div>{settings.masks.map((m, i) => <Button key={m.id} className="w-full justify-start" variant={selection === m.id ? "secondary" : "ghost"} onClick={() => setSelection(m.id)}>{t("Maske", "Mask")} {i + 1} · {m.shape === "rect" ? t("Firkant", "Rectangle") : t("Oval", "Oval")}</Button>)}{mask && <div className="space-y-3 border-t border-border pt-3">{pointInput(t("Maske", "Mask"), mask, (p) => editMask(p))}<div className="grid grid-cols-2 gap-2">{field(t("Bredde (%)", "Width (%)"), mask.w * 100, (w) => editMask({ w: w / 100 }))}{field(t("Højde (%)", "Height (%)"), mask.h * 100, (h) => editMask({ h: h / 100 }))}</div><Button variant="outline" size="sm" onClick={() => { save({ ...settings, masks: settings.masks.filter((m) => m.id !== mask.id) }); setSelection(null); }}>{t("Slet maske", "Delete mask")}</Button></div>}</>}
          {tab === "blend" && <><p className="text-sm text-muted-foreground">{t("Brug samme videofil på begge skærme. Vælg hvert kildeudsnit og nedton de kanter, der overlapper. Dette er ikke automatisk kalibrering.", "Use the same video file on both displays. Choose each source crop and soften overlapping edges. This is not automatic calibration.")}</p>{([['left', t('Venstre kant (%)', 'Left edge (%)')], ['right', t('Højre kant (%)', 'Right edge (%)')], ['top', t('Øverste kant (%)', 'Top edge (%)')], ['bottom', t('Nederste kant (%)', 'Bottom edge (%)')]] as const).map(([key, label]) => field(label, settings.blend[key] * 100, (n) => save({ ...settings, blend: { ...settings.blend, [key]: n / 100 } }), 0, 50))}{field("Gamma", settings.blend.gamma, (gamma) => save({ ...settings, blend: { ...settings.blend, gamma } }), 0.2, 4)}<div className="space-y-3 border-t border-border pt-3"><h3 className="text-sm font-semibold">{t("Udsnit af kildebilledet", "Source crop")}</h3>{pointInput(t("Kilde", "Source"), settings.crop, (p) => save({ ...settings, crop: { ...settings.crop, x: Math.min(0.999, p.x), y: Math.min(0.999, p.y), w: Math.min(settings.crop.w, 1 - p.x), h: Math.min(settings.crop.h, 1 - p.y) } }))}{field(t("Kildebredde (%)", "Source width (%)"), settings.crop.w * 100, (w) => save({ ...settings, crop: { ...settings.crop, w: w / 100 } }), 0.1, (1 - settings.crop.x) * 100)}{field(t("Kildehøjde (%)", "Source height (%)"), settings.crop.h * 100, (h) => save({ ...settings, crop: { ...settings.crop, h: h / 100 } }), 0.1, (1 - settings.crop.y) * 100)}<Button size="sm" variant="outline" onClick={() => save({ ...settings, crop: defaultScreen().crop, blend: defaultScreen().blend })}>{t("Nulstil kanter og udsnit", "Reset blend and crop")}</Button></div></>}
          {tab === "pixels" && <><p className="text-sm text-muted-foreground">{t("RGB-LED strips aflæser farver i billedet før hjørnetilretning. Hver pixel bruger 3 kanaler. Live output har forrang over lys-cues på de samme kanaler.", "RGB LED strips sample colors before corner mapping. Each pixel uses 3 channels. Live output takes precedence over light cues on the same channels.")}</p><Button variant="outline" size="sm" disabled={settings.strips.length >= 64} onClick={() => { const used = projection.screens.flatMap((s) => s.strips); const address = used.reduce((max, p) => Math.max(max, p.address + p.count * 3), 1); const p: PixelStrip = { id: uid(), name: `LED ${settings.strips.length + 1}`, start: { x: 0.1, y: 0.5 }, end: { x: 0.9, y: 0.5 }, count: 8, address, order: "RGB" }; save({ ...settings, strips: [...settings.strips, p] }); setSelection(p.id); }}>{t("+ LED-strip", "+ LED strip")}</Button>{settings.strips.map((p) => <Button key={p.id} variant={selection === p.id ? "secondary" : "ghost"} className="w-full justify-start" onClick={() => setSelection(p.id)}>{p.name} · {p.count} px</Button>)}{strip && <div className="space-y-3 border-t border-border pt-3"><label className="block space-y-1 text-xs">{t("Navn", "Name")}<input aria-label={t("LED-navn", "LED name")} className={input} value={strip.name} onChange={(e) => editStrip({ name: e.target.value })} /></label>{pointInput(t("Start", "Start"), strip.start, (start) => editStrip({ start }))}{pointInput(t("Slut", "End"), strip.end, (end) => editStrip({ end }))}{field(t("Antal pixels", "Pixel count"), strip.count, (count) => editStrip({ count: Math.floor(count) }), 1, 1706, 1)}<div className="grid grid-cols-2 gap-2">{field(t("Univers", "Universe"), dmxSplit(strip.address).u, (u) => editStrip({ address: (Math.floor(u) - 1) * 512 + dmxSplit(strip.address).ch }), 1, 10, 1)}{field(t("Startkanal", "Start channel"), dmxSplit(strip.address).ch, (ch) => editStrip({ address: (dmxSplit(strip.address).u - 1) * 512 + Math.floor(ch) }), 1, 512, 1)}</div><label className="block space-y-1 text-xs">{t("Farverækkefølge", "Color order")}<select className={input} value={strip.order} onChange={(e) => editStrip({ order: e.target.value as PixelStrip["order"] })}>{["RGB", "GRB", "BGR"].map((o) => <option key={o}>{o}</option>)}</select></label><Button variant="outline" size="sm" onClick={() => { save({ ...settings, strips: settings.strips.filter((p) => p.id !== strip.id) }); setSelection(null); }}>{t("Slet LED-strip", "Delete LED strip")}</Button></div>}<p className="text-xs text-muted-foreground">{universeCount(show.dmx)} {t("aktive universer. Flere vælges i showets DMX-indstillinger.", "active universes. Enable more in the show's DMX settings.")}</p>{patchErrors.map((e, i) => <p key={i} className="text-xs text-destructive">{e}</p>)}</>}
        </fieldset>
        {tab === "pixels" && <div className="space-y-3 border-t border-border p-4"><Button className="w-full" variant={visual.pixelsEnabled ? "destructive" : "outline"} disabled={!visual.isOpen() || (!visual.pixelsEnabled && (locked || !settings.strips.length || !!patchErrors.length || engine.shadow))} onClick={() => action(() => engine.enablePixelOutput(screen, !visual.pixelsEnabled))}>{visual.pixelsEnabled ? t("Stop video til DMX", "Stop video to DMX") : t("Aktivér video til DMX", "Enable video to DMX")}</Button><p className="text-xs text-muted-foreground">{isDesktop() ? t("Sender via showets Art-Net/sACN-indstillinger.", "Sends through the show's Art-Net/sACN settings.") : t("Browseren viser kun DMX-niveauer. Fysisk output kræver Windows-appen.", "The browser previews DMX levels only. Physical output requires the Windows app.")}</p><p className="text-xs text-muted-foreground">{t("Ændringer slår video til DMX fra. Stop alt slukker begge skærmes testbilleder og pixeloutput. Lukning af denne arbejdsflade stopper ikke et show.", "Edits disable video to DMX. Stop all clears both test patterns and pixel output. Closing this workspace does not stop a show.")}</p></div>}
        <p className="border-t border-border p-4 text-xs text-muted-foreground">{t("Tilretningen følger showet. Testgitter og aktivering af pixeloutput gemmes aldrig.", "Mapping travels with the show. Test patterns and pixel arming are never saved.")}</p>
      </aside>
    </div>
  </section>;
}
