import type { DmxSettings } from "./types";
import { tn } from "@/lib/show/appI18n";
import { activeDmxAddress } from "./dmx";

export interface Point { x: number; y: number }
export type Corners = [Point, Point, Point, Point];
export interface ProjectionMask { id: string; shape: "rect" | "ellipse"; x: number; y: number; w: number; h: number }
export interface PixelStrip { id: string; name: string; start: Point; end: Point; count: number; address: number; order: "RGB" | "GRB" | "BGR" }
export interface ProjectionScreen {
  corners: Corners;
  masks: ProjectionMask[];
  blend: { left: number; right: number; top: number; bottom: number; gamma: number };
  /** Region of the source image (normalized). Split a panoramic source across two outputs. */
  crop: { x: number; y: number; w: number; h: number };
  strips: PixelStrip[];
}
export type ProjectionSettings = { screens: [ProjectionScreen, ProjectionScreen] };
export const unit = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const finite = (n: number, fallback: number) => Number.isFinite(n) ? n : fallback;
export const defaultScreen = (): ProjectionScreen => ({
  corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
  masks: [], blend: { left: 0, right: 0, top: 0, bottom: 0, gamma: 1 },
  crop: { x: 0, y: 0, w: 1, h: 1 }, strips: [],
});
/** Clockwise convex quadrilateral: folded or singular surfaces are never sent to the output. */
export function validCorners(points: Corners): boolean {
  for (let i = 0; i < 4; i++) {
    const a = points[i]!, b = points[(i + 1) % 4]!, c = points[(i + 2) % 4]!;
    if (![a.x, a.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)) return false;
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0.0001) return false;
  }
  return true;
}
export function normalizeScreen(s?: ProjectionScreen): ProjectionScreen {
  const d = defaultScreen();
  if (!s) return d;
  const x = unit(s.crop?.x ?? 0), y = unit(s.crop?.y ?? 0);
  return { corners: s.corners?.length === 4 && validCorners(s.corners) ? s.corners.map((p) => ({ ...p })) as Corners : d.corners,
    masks: (s.masks ?? []).slice(0, 32).map((m) => ({ ...m, shape: m.shape === "ellipse" ? "ellipse" : "rect", x: unit(m.x), y: unit(m.y), w: unit(m.w), h: unit(m.h) })),
    blend: { left: unit(s.blend?.left ?? 0) / 1, right: unit(s.blend?.right ?? 0), top: unit(s.blend?.top ?? 0), bottom: unit(s.blend?.bottom ?? 0), gamma: Math.max(0.2, Math.min(4, finite(s.blend?.gamma ?? 1, 1))) },
    crop: { x, y, w: Math.max(0.001, Math.min(1 - x, finite(s.crop?.w ?? 1, 1))), h: Math.max(0.001, Math.min(1 - y, finite(s.crop?.h ?? 1, 1))) },
    strips: (s.strips ?? []).slice(0, 64).map((p) => ({ ...p, start: { x: unit(p.start.x), y: unit(p.start.y) }, end: { x: unit(p.end.x), y: unit(p.end.y) }, count: Math.max(1, Math.min(1706, Math.floor(finite(p.count, 1)))), address: Math.floor(finite(p.address, 1)), order: ["RGB", "GRB", "BGR"].includes(p.order) ? p.order : "RGB" })),
  };
}
export const normalizeProjection = (p?: ProjectionSettings): ProjectionSettings => ({ screens: [normalizeScreen(p?.screens?.[0]), normalizeScreen(p?.screens?.[1])] });

/** Unit-square homography, row-major. Solved without a rendering-library dependency. */
export function homography(c: Corners): number[] {
  const from = defaultScreen().corners;
  const rows: number[][] = [];
  from.forEach(({ x, y }, i) => { const p = c[i]!; rows.push([x, y, 1, 0, 0, 0, -p.x * x, -p.x * y, p.x], [0, 0, 0, x, y, 1, -p.y * x, -p.y * y, p.y]); });
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(rows[r]![col]!) > Math.abs(rows[pivot]![col]!)) pivot = r;
    [rows[col], rows[pivot]] = [rows[pivot]!, rows[col]!];
    const divisor = rows[col]![col]!;
    if (Math.abs(divisor) < 1e-10) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    rows[col] = rows[col]!.map((v) => v / divisor);
    for (let r = 0; r < 8; r++) if (r !== col) { const f = rows[r]![col]!; rows[r] = rows[r]!.map((v, j) => v - f * rows[col]![j]!); }
  }
  return [...rows.map((r) => r[8]!), 1];
}
export function projectPoint(c: Corners, p: Point): Point {
  const m = homography(c), z = m[6]! * p.x + m[7]! * p.y + 1;
  return { x: (m[0]! * p.x + m[1]! * p.y + m[2]!) / z, y: (m[3]! * p.x + m[4]! * p.y + m[5]!) / z };
}
export function projectionMatrix(c: Corners, w: number, h: number): string {
  const m = homography(c);
  return `matrix3d(${[m[0], m[3]! * h / w, 0, m[6]! / w, m[1]! * w / h, m[4], 0, m[7]! / h, 0, 0, 1, 0, m[2]! * w, m[5]! * h, 0, 1].join(",")})`;
}
export function stripPoints(p: PixelStrip): Point[] {
  return Array.from({ length: p.count }, (_, i) => { const k = p.count === 1 ? 0.5 : i / (p.count - 1); return { x: p.start.x + (p.end.x - p.start.x) * k, y: p.start.y + (p.end.y - p.start.y) * k }; });
}
export function pixelPatchErrors(p: ProjectionSettings, settings?: DmxSettings): string[] {
  const used = new Set<number>(), errors: string[] = [];
  p.screens.forEach((s, i) => s.strips.forEach((strip) => {
    if (!Number.isInteger(strip.count) || strip.count < 1 || strip.count > 1706 || !activeDmxAddress(strip.address, settings) || !activeDmxAddress(strip.address + strip.count * 3 - 1, settings)) errors.push(tn("{0} · {1}: DMX-adresse uden for aktive universer", i + 1, strip.name));
    else for (let ch = strip.address; ch < strip.address + strip.count * 3; ch++) { if (used.has(ch)) { errors.push(tn("{0} · {1}: DMX-kanaler overlapper", i + 1, strip.name)); break; } used.add(ch); }
  }));
  return errors;
}
/** Sample the pre-warp source surface, including masks, blending and cue opacity. */
export function samplePixels(data: Uint8ClampedArray, w: number, h: number, strips: PixelStrip[], opacity = 1): Map<number, number> {
  const levels = new Map<number, number>();
  strips.forEach((strip) => stripPoints(strip).forEach((p, i) => {
    const offset = (Math.min(h - 1, Math.floor(unit(p.y) * h)) * w + Math.min(w - 1, Math.floor(unit(p.x) * w))) * 4;
    const rgb: Record<string, number> = { R: data[offset] ?? 0, G: data[offset + 1] ?? 0, B: data[offset + 2] ?? 0 };
    [...strip.order].forEach((color, j) => levels.set(strip.address + i * 3 + j, Math.round((rgb[color] ?? 0) * unit(opacity))));
  }));
  return levels;
}
/** Canvas composition before the perspective transform. Pure local media, no cross-origin fetches. */
export function paintProjection(ctx: CanvasRenderingContext2D, s: ProjectionScreen, source: CanvasImageSource | null, test: boolean, fit: "contain" | "cover" = "contain") {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = "black"; ctx.fillRect(0, 0, w, h);
  if (test) {
    ctx.fillStyle = "#20282c"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "#e2edf2"; ctx.lineWidth = Math.max(1, w / 640);
    for (let i = 0; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(i * w / 16, 0); ctx.lineTo(i * w / 16, h); ctx.stroke(); }
    for (let i = 0; i <= 9; i++) { ctx.beginPath(); ctx.moveTo(0, i * h / 9); ctx.lineTo(w, i * h / 9); ctx.stroke(); }
    ctx.strokeStyle = "#59e8b3"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    ctx.fillStyle = "white"; ctx.font = `${Math.max(12, w / 32)}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("StageCueShow", w / 2, h / 2);
  } else if (source) {
    const media = source as HTMLVideoElement & HTMLImageElement;
    const sw = media.videoWidth || media.naturalWidth || Number(media.width), sh = media.videoHeight || media.naturalHeight || Number(media.height);
    if (sw > 0 && sh > 0) { const c = s.crop, cw = sw * c.w, ch = sh * c.h, scale = fit === "cover" ? Math.max(w / cw, h / ch) : Math.min(w / cw, h / ch); ctx.drawImage(source, sw * c.x, sh * c.y, cw, ch, (w - cw * scale) / 2, (h - ch * scale) / 2, cw * scale, ch * scale); }
  }
  ctx.fillStyle = "black";
  for (const m of s.masks) { if (m.shape === "ellipse") { ctx.beginPath(); ctx.ellipse((m.x + m.w / 2) * w, (m.y + m.h / 2) * h, m.w * w / 2, m.h * h / 2, 0, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(m.x * w, m.y * h, m.w * w, m.h * h); }
  const edges = [s.blend.left, s.blend.right, s.blend.top, s.blend.bottom];
  edges.forEach((size, i) => {
    if (!size) return;
    const x0 = i === 1 ? w : 0, y0 = i === 3 ? h : 0;
    const x1 = i === 0 ? size * w : i === 1 ? w * (1 - size) : 0;
    const y1 = i === 2 ? size * h : i === 3 ? h * (1 - size) : 0;
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let n = 0; n <= 16; n++) gradient.addColorStop(n / 16, `rgba(0,0,0,${1 - Math.pow(n / 16, s.blend.gamma)})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(i === 1 ? x1 : 0, i === 3 ? y1 : 0, i < 2 ? w * size : w, i < 2 ? h : h * size);
  });
}
