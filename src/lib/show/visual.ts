import { getAudio } from "./audioStore";
import { tn } from "@/lib/show/appI18n";
import { dbToGain } from "./logic";
import type { VisualCue } from "./types";
import type { ActiveRow } from "./engine";
import { normalizeScreen, paintProjection, projectionMatrix, samplePixels, type ProjectionScreen } from "./projection";

interface Layer {
  cue: VisualCue; element: HTMLVideoElement | HTMLImageElement; url: string;
  started: number; offset: number; paused: boolean; duration: number;
  fade: Animation | null; stopping: boolean;
}

export function visualDuration(cue: VisualCue, videoDuration = 0): number {
  if (cue.type === "image") return cue.duration > 0 ? cue.duration : Infinity;
  return cue.loop ? Infinity : videoDuration;
}

/** One explicitly opened display window; a console owns one per screen. No browser globals at module load. */
export class VisualOutput {
  constructor(readonly screen: 1 | 2 = 1) {}
  private display: Window | null = null;
  private layer: Layer | null = null;
  private generation = 0;
  private requestedId: string | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private durations = new Map<string, number>();
  onError: (message: string) => void = () => {};
  onPixels: (values: Map<number, number>) => void = () => {};
  private surface: HTMLCanvasElement | null = null;
  private sampler: HTMLCanvasElement | null = null;
  private settings = normalizeScreen();
  private test = false;
  private pixels = false;
  private pixelChannels = new Set<number>();
  get testPattern() { return this.test; }
  get pixelsEnabled() { return this.pixels; }
  configureProjection(settings?: ProjectionScreen) {
    this.enablePixels(false); // changing a patch must never start physical output
    this.settings = normalizeScreen(settings);
    this.renderProjection();
  }
  setTestPattern(enabled: boolean) {
    if (enabled && !this.isOpen()) throw new Error(tn("Åbn skærm {0} før testbilledet.", this.screen));
    this.test = enabled;
    this.renderProjection();
  }
  enablePixels(enabled: boolean) {
    if (enabled && !this.isOpen()) throw new Error(tn("Åbn skærm {0} før video til DMX.", this.screen));
    this.pixels = enabled;
    if (!enabled) this.clearPixels();
  }
  private clearPixels() {
    if (this.pixelChannels.size) this.onPixels(new Map([...this.pixelChannels].map((ch) => [ch, 0])));
    this.pixelChannels.clear();
  }
  preview(ctx: CanvasRenderingContext2D) {
    if (this.surface && this.isOpen()) { ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.globalAlpha = Number(this.surface.style.opacity || 1); ctx.drawImage(this.surface, 0, 0, ctx.canvas.width, ctx.canvas.height); ctx.globalAlpha = 1; return true; }
    return false;
  }
  private renderProjection() {
    const canvas = this.surface, display = this.display;
    if (!canvas || !display || display.closed) return;
    try {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const l = this.layer;
      paintProjection(ctx, this.settings, l?.element ?? null, this.test, l?.cue.fit);
      const w = Math.max(1, display.innerWidth), h = Math.max(1, display.innerHeight);
      canvas.style.transform = projectionMatrix(this.settings.corners, w, h);
      const opacity = this.test ? 1 : l ? Number(display.getComputedStyle(l.element).opacity || 1) : 0;
      canvas.style.opacity = String(opacity);
      if (this.pixels && (this.test || l)) {
        const sample = this.sampler?.getContext("2d", { willReadFrequently: true });
        if (sample) {
          sample.drawImage(canvas, 0, 0, sample.canvas.width, sample.canvas.height);
          const data = sample.getImageData(0, 0, sample.canvas.width, sample.canvas.height);
          const values = samplePixels(data.data, data.width, data.height, this.settings.strips, opacity);
          this.pixelChannels = new Set(values.keys()); this.onPixels(values);
        }
      } else if (!l && !this.test) this.clearPixels();
    } catch (error) { this.enablePixels(false); this.onError(tn("Projektion: {0}", error instanceof Error ? error.message : String(error))); }
  }

  open() {
    if (this.display && !this.display.closed) { this.display.focus(); return; }
    const display = window.open("", this.screen === 1 ? "stagecueshow-projection" : `stagecueshow-projection-${this.screen}`, `popup,width=960,height=540,left=${(this.screen - 1) * 240},top=${(this.screen - 1) * 120}`);
    if (!display) throw new Error(tn("Tillad pop op-vinduer for at åbne skærm {0}.", this.screen));
    this.display = display;
    const doc = display.document;
    doc.title = tn("StageCueShow · Skærm {0}", this.screen);
    doc.body.replaceChildren();
    const style = doc.createElement("style");
    doc.documentElement.style.setProperty("--projection", getComputedStyle(document.documentElement).getPropertyValue("--projection"));
    style.textContent = "html,body{margin:0;width:100%;height:100%;overflow:hidden;background:var(--projection,#000)}img,video{position:absolute;inset:0;width:100%;height:100%;visibility:hidden}canvas{position:absolute;inset:0;width:100%;height:100%;transform-origin:0 0}";
    doc.head.append(style);
    this.surface = doc.createElement("canvas"); this.surface.width = 1280; this.surface.height = 720;
    this.surface.setAttribute("aria-label", `StageCueShow · Projektion ${this.screen}`);
    doc.body.append(this.surface);
    this.sampler = doc.createElement("canvas"); this.sampler.width = 160; this.sampler.height = 90;
    this.renderProjection();
    doc.body.addEventListener("dblclick", () => {
      if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
      else void doc.documentElement.requestFullscreen().catch(() => {});
    });
    display.addEventListener("pagehide", () => {
      this.stop("all"); this.display = null;
      if (this.tick) clearInterval(this.tick);
      this.tick = null;
    });
    if (this.tick) clearInterval(this.tick);
    this.tick = setInterval(() => {
      const l = this.layer;
      if (this.display?.closed) {
        this.stop("all"); this.display = null;
        if (this.tick) clearInterval(this.tick);
        this.tick = null;
        this.onError(tn("Skærm {0} blev lukket.", this.screen));
        return;
      }
      if (l?.cue.type === "video") {
        const opacity = Number(this.display?.getComputedStyle(l.element).opacity ?? 1);
        (l.element as HTMLVideoElement).volume = Math.min(1, dbToGain(l.cue.volume)) * opacity;
      }
      this.renderProjection();
      if (!l || l.paused || l.stopping || !Number.isFinite(l.duration)) return;
      const remaining = l.duration - this.elapsed(l);
      if (remaining <= Math.max(0, l.cue.fadeOut)) this.stop(l.cue.id, Math.max(0, remaining));
    }, 40);
  }

  isOpen() { return !!this.display && !this.display.closed; }
  durationOf(cue: VisualCue) { return visualDuration(cue, cue.fileId ? this.durations.get(cue.fileId) ?? 0 : 0); }

  async play(cue: VisualCue, audioOutput: string) {
    if (!this.isOpen()) throw new Error(tn("Åbn skærm {0} under Værktøjer før GO.", this.screen));
    if (!cue.fileId) throw new Error(tn("Ingen mediefil valgt."));
    const generation = ++this.generation;
    this.requestedId = cue.id;
    const blob = await getAudio(cue.fileId);
    if (generation !== this.generation) return;
    if (!blob) throw new Error(tn("Mediefilen mangler på denne computer."));
    const doc = this.display?.document;
    if (!doc) return;
    const element = cue.type === "video" ? doc.createElement("video") : doc.createElement("img");
    const url = URL.createObjectURL(blob);
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => finish(new Error(tn("Mediefilen kunne ikke åbnes."))), 15000);
        const finish = (error?: Error) => {
          clearTimeout(timeout); element.onload = null; element.onerror = null;
          if (element.tagName === "VIDEO") (element as HTMLVideoElement).onloadedmetadata = null;
          error ? reject(error) : resolve();
        };
        element.onerror = () => finish(new Error(tn("Medieformatet understøttes ikke på denne computer.")));
        if (cue.type === "video") {
          const video = element as HTMLVideoElement;
          video.preload = "auto"; video.playsInline = true;
          video.onloadedmetadata = () => finish();
        } else element.onload = () => finish();
        element.src = url;
      });
      if (generation !== this.generation || !this.isOpen()) { this.release(element, url); return; }
      if (cue.type === "video") {
        const video = element as HTMLVideoElement;
        this.durations.set(cue.fileId, video.duration);
        video.loop = cue.loop; video.muted = cue.muted;
        video.volume = Math.min(1, dbToGain(cue.volume));
        const sink = video as HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> };
        if (!cue.muted && audioOutput) {
          if (!sink.setSinkId || audioOutput.startsWith("asio:")) throw new Error(tn("Denne videolydudgang understøttes ikke; vælg en Windows-udgang eller slå videolyd fra."));
          await sink.setSinkId(audioOutput);
        }
        if (generation !== this.generation) { this.release(element, url); return; }
        await video.play();
      }
      if (generation !== this.generation) { this.release(element, url); return; }
      const previous = this.layer;
      element.style.objectFit = cue.fit;
      doc.body.append(element);
      const duration = this.durationOf(cue);
      const layer: Layer = { cue, element, url, started: performance.now(), offset: 0, paused: false, duration, fade: null, stopping: false };
      this.test = false;
      this.layer = layer;
      if (cue.fadeIn > 0) layer.fade = element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: cue.fadeIn * 1000, fill: "forwards" });
      if (previous) this.dispose(previous);
      this.renderProjection();
    } catch (error) { this.release(element, url); throw error; }
    finally { if (generation === this.generation) this.requestedId = null; }
  }

  private elapsed(l: Layer) {
    if (l.cue.type === "video") return (l.element as HTMLVideoElement).currentTime;
    return l.offset + (l.paused ? 0 : (performance.now() - l.started) / 1000);
  }
  private release(element: HTMLImageElement | HTMLVideoElement, url: string) {
    if (element.tagName === "VIDEO") { const video = element as HTMLVideoElement; video.pause(); video.removeAttribute("src"); video.load(); }
    element.remove(); URL.revokeObjectURL(url);
  }
  private dispose(l: Layer) { l.fade?.cancel(); this.release(l.element, l.url); }
  stop(target = "all", seconds = 0) {
    if (target === "all") { this.test = false; this.enablePixels(false); }
    if (target === "all" || target === this.requestedId) { ++this.generation; this.requestedId = null; }
    const l = this.layer;
    if (!l || (target !== "all" && target !== l.cue.id)) { this.renderProjection(); return; }
    const clear = () => { if (this.layer === l) this.layer = null; this.dispose(l); if (!this.layer) this.clearPixels(); this.renderProjection(); };
    if (seconds <= 0 || l.paused) return clear();
    l.stopping = true;
    const opacity = this.display?.getComputedStyle(l.element).opacity ?? "1";
    l.fade?.cancel();
    l.fade = l.element.animate([{ opacity }, { opacity: 0 }], { duration: seconds * 1000, fill: "forwards" });
    void l.fade.finished.then(clear).catch(() => {});
  }
  pause(target: string) {
    const l = this.layer;
    if (!l || l.stopping || (target !== "all" && target !== l.cue.id)) return;
    if (l.cue.type === "video") {
      const v = l.element as HTMLVideoElement;
      if (l.paused) void v.play().catch(() => this.onError(tn("Videolyd blev blokeret; tillad afspilning i projektorvinduet."))); else v.pause();
    } else { l.offset = this.elapsed(l); l.started = performance.now(); }
    l.paused = !l.paused;
    if (l.paused) l.fade?.pause(); else l.fade?.play();
  }
  snapshot(): ActiveRow[] {
    const l = this.layer;
    return l ? [{ key: l.cue.id, cueId: l.cue.id, name: l.cue.name, type: l.cue.type, state: l.paused ? "paused" : "run", elapsed: this.elapsed(l), duration: Number.isFinite(l.duration) ? l.duration : null }] : [];
  }
  close() {
    this.stop();
    if (this.tick) clearInterval(this.tick);
    this.tick = null; this.display?.close(); this.display = null; this.surface = null; this.sampler = null;
  }
}