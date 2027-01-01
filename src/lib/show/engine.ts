import { normalizeProjection, pixelPatchErrors, type ProjectionSettings } from "./projection";
import { tn } from "@/lib/show/appI18n";
import { VisualOutput } from "./visual";
import { sendOsc } from "./osc";
import { dmx } from "./dmx";
import { getAudio } from "./audioStore";
import { dbToGain, deepCues, groupDuration, isPlaylist, midiBytes, playlistOrder, trimSpan } from "./logic";
import { asioBridge, isAsio, listAsio, openAsio, savedAsioLatency, setAsioLatency, type AsioBridge } from "./asio";
import type { TxEvent } from "./failover";
import type { AudioCue, Cue, GroupCue, MidiMsg } from "./types";
import { LFO_HZ, lfoOf, lfoValue } from "./lfo";

interface MixNodes { trim: GainNode; hpf: BiquadFilterNode; low: BiquadFilterNode; mid: BiquadFilterNode; high: BiquadFilterNode }

function applyMix(m: MixNodes, c: AudioCue) {
  m.trim.gain.value = dbToGain(c.trim ?? 0);
  m.hpf.frequency.value = c.hpf ? 80 : 10;
  m.low.gain.value = c.eqLow ?? 0;
  m.mid.gain.value = c.eqMid ?? 0;
  m.mid.frequency.value = c.eqMidFreq ?? 1000;
  m.high.gain.value = c.eqHigh ?? 0;
}

function buildMix(ctx: AudioContext, from: AudioNode, to: AudioNode, c: AudioCue): MixNodes {
  const trim = ctx.createGain();
  const hpf = ctx.createBiquadFilter(); hpf.type = "highpass"; hpf.Q.value = 0.7;
  const low = ctx.createBiquadFilter(); low.type = "lowshelf"; low.frequency.value = 100;
  const mid = ctx.createBiquadFilter(); mid.type = "peaking"; mid.Q.value = 1;
  const high = ctx.createBiquadFilter(); high.type = "highshelf"; high.frequency.value = 10000;
  from.connect(trim); trim.connect(hpf); hpf.connect(low); low.connect(mid); mid.connect(high); high.connect(to);
  const m = { trim, hpf, low, mid, high };
  applyMix(m, c);
  return m;
}

interface Player {
  cue: AudioCue;
  ctx: AudioContext;
  buffer: AudioBuffer;
  gain: GainNode;
  pan: StereoPannerNode;
  mix?: MixNodes;
  source: AudioBufferSourceNode | null;
  offset: number;
  startedCtx: number;
  paused: boolean;
  start: number;
  end: number;
}

export interface ActiveRow {
  key: string;
  cueId: string;
  name: string;
  type: string;
  state: "pre" | "post" | "run" | "paused";
  elapsed: number;
  duration: number | null;
}

type AnyCtx = AudioContext & { setSinkId?: (id: string) => Promise<void> };

export class Engine {
  /** Two independent display windows; a visual cue picks one, and stop/pause reach both. */
  readonly visuals = [new VisualOutput(1), new VisualOutput(2)] as const;
  get visual() { return this.visuals[0]; }
  private screenOf(cue: { screen?: 1 | 2 }) { return this.visuals[cue.screen === 2 ? 1 : 0]; }
  private transportGeneration = 0;
  openVisual(screen: 1 | 2 = 1) { const v = this.visuals[screen - 1]!; v.onError = (message) => this.onError(message); v.open(); }
  closeVisual() { this.visuals.forEach((v) => v.close()); }
  private projection = normalizeProjection();
  configureProjection(settings?: ProjectionSettings) {
    this.projection = normalizeProjection(settings);
    this.visuals.forEach((v, i) => {
      v.onPixels = (values) => { if (!dmx.hold && !this.shadow) dmx.fadeTo(values, 0); };
      v.configureProjection(this.projection.screens[i]);
    });
  }
  enablePixelOutput(screen: 1 | 2, enabled: boolean) {
    if (enabled) {
      if (this.shadow || dmx.hold) throw new Error(tn("Backup-PC må ikke sende video til DMX."));
      const errors = pixelPatchErrors(this.projection, dmx.settings);
      if (errors.length) throw new Error(errors.join(" · "));
      if (!this.projection.screens[screen - 1]?.strips.length) throw new Error(tn("Tilføj en LED-strip før video til DMX."));
    }
    this.visuals[screen - 1]!.enablePixels(enabled);
  }
  private ctxs = new Map<string, AudioContext>();
  /** Operator pause lock: all firing paths, including remote/timecode/test, share this gate. */
  operatorLocked = false;
  audioHealth() { return [...this.ctxs.values()].map((ctx) => ctx.state); }
  private buffers = new Map<string, AudioBuffer>();
  private players = new Map<string, Player>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private pending = new Map<string, { cueId: string; name: string; type: string; start: number; dur: number }>();
  private follows = new Map<string, { name: string; type: string; nextId: string; start: number; dur: number }>();
  private waits = new Map<string, { name: string; start: number; dur: number }>();
  private timedRuns = new Map<string, { name: string; type: string; start: number; dur: number }>();
  /** Running CC LFOs, keyed by cue and message. */
  private lfos = new Map<string, { cueId: string; name: string; start: number; dur: number; timer: ReturnType<typeof setInterval>; finish?: () => void }>();
  /** Running playlists: group id → run token (a new GO or a stop invalidates the old run). */
  private groups = new Map<string, number>();
  private groupSeq = 0;
  private playlists = new Map<string, GroupCue>();
  /** Operator transport actions (GO, stop, panic), so a backup PC can follow along. */
  onTx: (e: Omit<TxEvent, "n">) => void = () => {};
  /** Playback position, including auto-follow; never a new operator transport event. */
  onCueStart: (cue: Cue) => void = () => {};
  /** Backup PC while it follows the master: play along, but send no MIDI/OSC so nothing is doubled. */
  shadow = false;
  midi: MIDIAccess | null = null;
  onError: (msg: string) => void = () => {};
  onMidiIn: (bytes: number[]) => void = () => {};
  onMidiLog: (dir: "in" | "out", port: string, bytes: number[]) => void = () => {};
  onMidiPorts: (outs: string[], ins: string[]) => void = () => {};
  /** Maps numbered outputs ("#1") to real hardware for this PC. */
  resolveAudio: (id: string) => string = (id) => id;
  resolveMidi: (port: string) => string = (p) => p;
  private masters = new Map<AudioContext, GainNode>();
  private asioOut = new Map<AudioContext, { node: AsioBridge; ch: number }>();
  /** Change the ASIO safety buffer live on every open ASIO output. */
  async asioLatency(ms: number) { await setAsioLatency(ms, [...this.asioOut.values()].map((a) => a.node)); }
  private muted = false;
  private attachInputs() {
    if (!this.midi) return;
    this.midi.inputs.forEach((inp) => {
      inp.onmidimessage = (e) => {
        if (!e.data) return;
        const b = Array.from(e.data);
        if (b[0] === 0xf8 || b[0] === 0xfe || b[0] === 0xf1) return; // skip clock/active sensing noise
        this.onMidiLog("in", inp.name ?? inp.id, b);
        this.onMidiIn(b);
      };
    });
  }
  midiInputs(): string[] {
    return this.midi ? Array.from(this.midi.inputs.values()).filter((i) => i.state !== "disconnected").map((i) => i.name ?? i.id) : [];
  }
  setMute(m: boolean) {
    this.muted = m;
    this.masters.forEach((g, c) => g.gain.setTargetAtTime(m ? 0 : 1, c.currentTime, 0.02));
  }
  isMuted() { return this.muted; }
  private master(c: AudioContext) {
    let g = this.masters.get(c);
    if (!g) {
      const asio = this.asioOut.get(c);
      const n = asio ? Math.min(32, asio.ch) : Math.min(32, c.destination.maxChannelCount || 2);
      if (!asio && n > 2) { c.destination.channelCount = n; c.destination.channelCountMode = "explicit"; c.destination.channelInterpretation = "discrete"; }
      g = c.createGain(); g.channelCount = Math.max(2, n); g.channelCountMode = "explicit"; g.channelInterpretation = "discrete";
      g.gain.value = this.muted ? 0 : 1; g.connect(asio ? asio.node : c.destination); this.masters.set(c, g);
    }
    return g;
  }
  /** Number of hardware channels on an output (ASIO/multichannel interfaces report up to 32). */
  async channelCount(outputId: string): Promise<number> {
    const c = await this.ctx(outputId);
    const asio = this.asioOut.get(c);
    return Math.max(2, Math.min(32, asio ? asio.ch : c.destination.maxChannelCount || 2));
  }
  /** Play a 1 s 1 kHz test tone on the chosen channel(s), to check which outputs reach the mixer. */
  async testTone(outputId: string, ch: number, mono: boolean) {
    if (this.operatorLocked) return;
    const generation = this.transportGeneration;
    const c = await this.ctx(outputId);
    if (this.operatorLocked || generation !== this.transportGeneration) return;
    const o = c.createOscillator(); o.frequency.value = 1000;
    const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.02);
    g.gain.setValueAtTime(0.25, t + 0.95); g.gain.linearRampToValueAtTime(0, t + 1);
    o.connect(g); g.channelCount = 2; g.channelCountMode = "explicit";
    this.route(c, g, ch, mono); o.start(t); o.stop(t + 1.05);
  }
  private pflSrc: AudioBufferSourceNode | null = null;
  /** Pre-listen a file on the PFL output without firing the cue. Resolves when playback ends. */
  async pfl(fileId: string, outputId: string, ch: number, onEnd: () => void) {
    if (this.operatorLocked) return;
    const generation = this.transportGeneration;
    this.stopPfl();
    const c = await this.ctx(outputId);
    const buf = await this.buffer(fileId, c);
    if (this.operatorLocked || generation !== this.transportGeneration) { onEnd(); return; }
    const src = c.createBufferSource(); src.buffer = buf;
    const g = c.createGain(); g.channelCount = 2; g.channelCountMode = "explicit";
    src.connect(g);
    // PFL bypasses the PA mute: route straight to the destination channels.
    const n = c.destination.channelCount;
    if (this.asioOut.has(c) || n > 2 || ch > 1) this.route(c, g, ch, false); else g.connect(c.destination);
    src.onended = () => { if (this.pflSrc === src) this.pflSrc = null; onEnd(); };
    src.start(); this.pflSrc = src;
  }
  stopPfl() { try { this.pflSrc?.stop(); } catch { /* already stopped */ } this.pflSrc = null; }
  /** Send a stereo node to channels ch/ch+1 (or ch only if mono) of the output. */
  private route(c: AudioContext, node: AudioNode, ch: number, mono: boolean) {
    const master = this.master(c);
    const n = master.channelCount;
    if (n <= 2 && ch <= 1 && !mono) { node.connect(master); return; }
    const first = Math.max(0, Math.min(n - 1, ch - 1));
    const split = c.createChannelSplitter(2);
    const merge = c.createChannelMerger(n);
    node.connect(split);
    if (mono) { split.connect(merge, 0, first); split.connect(merge, 1, first); }
    else { split.connect(merge, 0, first); split.connect(merge, 1, Math.min(n - 1, first + 1)); }
    merge.connect(master);
  }
  /** Decoded audio for waveform display. */
  async decoded(fileId: string, outputId = ""): Promise<AudioBuffer> {
    return this.buffer(fileId, await this.ctx(outputId));
  }

  async initMidi(): Promise<string[]> {
    if (!navigator.requestMIDIAccess) throw new Error(tn("Web MIDI understøttes ikke i denne browser (brug Chrome/Edge)"));
    this.midi = await navigator.requestMIDIAccess({ sysex: false });
    this.attachInputs();
    this.midi.onstatechange = () => { this.attachInputs(); this.onMidiPorts(this.midiOutputs(), this.midiInputs()); };
    return this.midiOutputs();
  }
  midiOutputs(): string[] {
    return this.midi ? Array.from(this.midi.outputs.values()).filter((o) => o.state !== "disconnected").map((o) => o.name ?? o.id) : [];
  }
  private midiOut(m: MidiMsg) {
    const port = this.resolveMidi(m.port);
    const out = this.midi && Array.from(this.midi.outputs.values()).find((o) => (o.name ?? o.id) === port);
    if (!out) { this.onError(tn("MIDI-port ikke fundet: {0}{1}", m.port !== port ? `${m.port} → ` : "", port || "(ingen valgt)")); return null; }
    return { out, port };
  }
  /** Send one message now; an LFO message starts its sweep (shown in the active list until it ends or is stopped). */
  sendMidi(m: MidiMsg, cueId = "test", name = "CC LFO") {
    if (this.operatorLocked) return;
    if (m.kind === "lfo") return this.startLfo(cueId, name, m);
    const to = this.midiOut(m);
    if (!to) return;
    const b = midiBytes(m);
    to.out.send(b);
    this.onMidiLog("out", to.port, b);
  }
  private startLfo(cueId: string, name: string, m: MidiMsg) {
    const key = `${cueId}:${m.id}`;
    this.stopLfo(key);
    if (this.shadow) return;
    const to = this.midiOut(m);
    if (!to) return;
    const l = lfoOf(m);
    const start = performance.now();
    let last = -1;
    const finish = () => {
      if (l.endValue === undefined || this.shadow || to.out.state === "disconnected") return;
      try {
        const b = midiBytes({ ...m, kind: "cc", data2: l.endValue });
        to.out.send(b); last = l.endValue; this.onMidiLog("out", to.port, b);
      } catch { /* port closed while stopping */ }
    };
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      const done = l.duration > 0 && t >= l.duration;
      // Check the connection even while the CC value is held constant.
      if (to.out.state === "disconnected") {
        this.stopLfo(key); this.onError(`${name}: MIDI port disconnected: ${to.port}`); return;
      }
      if (done && l.endValue !== undefined) { this.stopLfo(key, true); return; }
      const v = lfoValue(l, done ? l.duration : t);
      // Only changed values go out, so a slow sweep never floods the MIDI line.
      if (v !== last) {
        try {
          const b = midiBytes({ ...m, kind: "cc", data2: v });
          to.out.send(b); last = v; this.onMidiLog("out", to.port, b);
        } catch (e) { this.stopLfo(key); this.onError(`${name}: ${(e as Error).message}`); return; }
      }
      if (done) this.stopLfo(key);
    };
    this.lfos.set(key, { cueId, name, start, dur: l.duration, timer: setInterval(tick, 1000 / LFO_HZ), finish });
    tick();
  }
  private stopLfo(key: string, sendEnd = false) {
    const l = this.lfos.get(key);
    if (!l) return;
    clearInterval(l.timer);
    this.lfos.delete(key);
    if (sendEnd) l.finish?.();
  }
  /** Stop the LFOs of these cues ("all" = every one), sending each LFO's optional end value. */
  private stopLfos(ids: string[] | "all") {
    this.lfos.forEach((l, key) => { if (ids === "all" || ids.includes(l.cueId)) this.stopLfo(key, true); });
  }

  private async ctx(rawId: string): Promise<AudioContext> {
    const outputId = this.resolveAudio(rawId);
    let c = this.ctxs.get(outputId);
    if (!c && isAsio(outputId)) {
      const info = await openAsio(outputId);
      c = new AudioContext({ latencyHint: "interactive", sampleRate: info.rate });
      const node = await asioBridge(c, info.channels);
      this.asioOut.set(c, { node, ch: info.channels });
      await setAsioLatency(savedAsioLatency(), [node]);
      this.ctxs.set(outputId, c);
    }
    if (!c) {
      if (outputId) {
        // WebView2 honours the device most reliably when it is given at construction time.
        try { c = new AudioContext({ latencyHint: "interactive", sinkId: outputId } as AudioContextOptions); } catch { c = undefined; }
        const any = (c ?? new AudioContext({ latencyHint: "interactive" })) as AnyCtx;
        c = any;
        const cur = (any as unknown as { sinkId?: unknown }).sinkId;
        if (cur !== outputId) {
          if (any.setSinkId) await any.setSinkId(outputId).catch(() => this.onError(tn("Kunne ikke vælge lydudgang – bruger standard")));
          else this.onError(tn("Browseren understøtter ikke valg af lydudgang"));
        }
      } else c = new AudioContext({ latencyHint: "interactive" });
      this.ctxs.set(outputId, c);
    }
    if (c.state === "suspended") await c.resume();
    return c;
  }
  unlock() {
    this.ctxs.forEach((c) => c.state === "suspended" && c.resume());
  }
  invalidateBuffer(fileId: string) {
    this.buffers.delete(fileId);
  }

  private async buffer(fileId: string, ctx: AudioContext) {
    const hit = this.buffers.get(fileId);
    if (hit) return hit;
    const blob = await getAudio(fileId);
    if (!blob) throw new Error(tn("Lydfil mangler – vælg filen igen"));
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    this.buffers.set(fileId, buf);
    return buf;
  }

  async preload(cues: Cue[]) {
    for (const c of deepCues(cues)) if (c.type === "audio" && c.fileId) await this.buffer(c.fileId, await this.ctx(c.outputId)).catch(() => {});
  }

  private startSource(p: Player) {
    const src = p.ctx.createBufferSource();
    src.buffer = p.buffer;
    src.loop = p.cue.loop;
    src.connect(p.gain);
    const len = p.end - p.start;
    src.onended = () => {
      if (p.source === src && !p.paused) this.removePlayer(p.cue.id);
    };
    p.source = src;
    p.startedCtx = p.ctx.currentTime;
    if (p.cue.loop) {
      src.loopStart = p.start;
      src.loopEnd = p.end;
      src.start(0, p.start + (p.offset % len));
    } else src.start(0, p.start + p.offset, Math.max(0, len - p.offset));
  }

  private async playAudio(cue: AudioCue) {
    if (!cue.fileId) return this.onError(tn("\"{0}\": ingen lydfil valgt", cue.name));
    const generation = this.transportGeneration;
    const ctx = await this.ctx(cue.outputId);
    const buffer = await this.buffer(cue.fileId, ctx);
    if (this.operatorLocked || generation !== this.transportGeneration) return;
    this.removePlayer(cue.id);
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, cue.pan));
    const mix = buildMix(ctx, gain, pan, cue);
    this.route(ctx, pan, cue.channel ?? 1, !!cue.mono);
    const span = trimSpan(buffer.duration, cue.startTime, cue.endTime);
    const target = dbToGain(cue.volume);
    const now = ctx.currentTime;
    if (cue.fadeIn > 0) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(target, now + cue.fadeIn);
    } else gain.gain.setValueAtTime(target, now);
    if (!cue.loop && cue.fadeOut > 0 && span.len > cue.fadeOut) {
      const t = now + span.len - cue.fadeOut;
      gain.gain.setValueAtTime(target, t);
      gain.gain.linearRampToValueAtTime(0, now + span.len);
    }
    const p: Player = { cue, ctx, buffer, gain, pan, mix, source: null, offset: 0, startedCtx: now, paused: false, start: span.start, end: span.end };
    this.players.set(cue.id, p);
    this.startSource(p);
  }

  /** Live-update EQ/trim/pan of a playing audio cue from the mini-mixer. */
  liveMix(cue: AudioCue) {
    const p = this.players.get(cue.id);
    if (!p) return;
    p.cue = { ...p.cue, ...cue };
    if (p.mix) applyMix(p.mix, p.cue);
    p.pan.pan.value = Math.max(-1, Math.min(1, cue.pan));
  }

  private removePlayer(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.source) {
      p.source.onended = null;
      try {
        p.source.stop();
      } catch {}
    }
    p.gain.disconnect();
    this.players.delete(id);
  }

  private targets(target: string): Player[] {
    if (target === "all") return [...this.players.values()];
    // A playlist as target means whichever of its items is playing.
    const list = this.playlists.get(target);
    const ids = list ? deepCues(list.children).map((c) => c.id) : [target];
    return ids.map((id) => this.players.get(id)).filter(Boolean) as Player[];
  }

  private fade(p: Player, to: number, dur: number, stopAfter: boolean) {
    const g = p.gain.gain;
    const now = p.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (dur > 0) g.linearRampToValueAtTime(to, now + dur);
    else g.setValueAtTime(to, now);
    if (stopAfter) this.later(dur, () => this.removePlayer(p.cue.id), true);
  }

  private togglePause(p: Player) {
    if (!p.paused) {
      p.offset += p.ctx.currentTime - p.startedCtx;
      p.paused = true;
      if (p.source) {
        p.source.onended = null;
        p.source.stop();
      }
      p.source = null;
    } else {
      p.paused = false;
      this.startSource(p);
    }
  }

  durationOf(cue: Cue): number {
    switch (cue.type) {
      case "audio": {
        const b = cue.fileId ? this.buffers.get(cue.fileId) : undefined;
        return cue.loop ? Infinity : b ? trimSpan(b.duration, cue.startTime, cue.endTime).len : 0;
      }
      case "video":
      case "image":
        return this.screenOf(cue).durationOf(cue);
      case "wait":
      case "fade":
      case "stop":
        return cue.duration;
      case "group":
        return groupDuration(cue.children, (c) => this.durationOf(c), cue);
      case "midi":
        return cue.messages.reduce((d, m) => (m.kind === "lfo" ? Math.max(d, lfoOf(m).duration || Infinity) : d), 0);
      default:
        return 0;
    }
  }

  async execute(cue: Cue) {
    if (this.operatorLocked) return false;
    try {
      switch (cue.type) {
        case "video":
        case "image":
          await this.screenOf(cue).play(cue, this.resolveAudio(cue.outputId));
          break;
        case "audio":
          await this.playAudio(cue);
          break;
        case "midi":
          if (!this.shadow) cue.messages.forEach((m) => this.sendMidi(m, cue.id, cue.name));
          break;
        case "dmx":
          dmx.run(cue);
          this.trackRun(cue, cue.fade);
          break;
        case "osc": {
          const err = this.shadow ? null : await sendOsc(cue);
          if (err) this.onError(err);
          break;
        }
        case "fade":
          this.targets(cue.target).forEach((p) => this.fade(p, dbToGain(cue.volume), cue.duration, cue.stopAfter));
          this.trackRun(cue, cue.duration);
          break;
        case "stop":
          this.cancelQueued(cue.target);
          this.visuals.forEach((v) => v.stop(cue.target, cue.duration));
          this.targets(cue.target).forEach((p) =>
            cue.duration > 0 ? this.fade(p, 0, cue.duration, true) : this.removePlayer(p.cue.id),
          );
          this.stopLfos(cue.target === "all" ? "all" : [cue.target, ...deepCues(this.playlists.get(cue.target)?.children ?? []).map((c) => c.id)]);
          if (cue.target === "all") { this.groups.forEach((_, id) => this.endPlaylist(id)); } else this.endPlaylist(cue.target);
          break;
        case "pause":
          this.visuals.forEach((v) => v.pause(cue.target));
          this.targets(cue.target).forEach((p) => this.togglePause(p));
          break;
        case "wait": {
          const key = cue.id;
          const wait = { name: cue.name, start: performance.now(), dur: cue.duration };
          this.waits.set(key, wait);
          this.later(cue.duration, () => { if (this.waits.get(key) === wait) this.waits.delete(key); });
          break;
        }
        case "memo":
          break;
        case "group":
          if (isPlaylist(cue)) { this.runPlaylist(cue); break; }
          cue.children.forEach((ch) => {
            if (ch.preWait <= 0) return void this.execute(ch);
            const key = `${cue.id}>${ch.id}`;
            this.pending.set(key, { cueId: ch.id, name: ch.name, type: ch.type, start: performance.now(), dur: ch.preWait });
            this.later(ch.preWait, () => { if (!this.pending.delete(key)) return; void this.execute(ch); });
          });
          break;
      }
      return true;
    } catch (e) {
      this.onError(`"${cue.name}": ${(e as Error).message}`);
      return false;
    }
  }

  /** Stop a playlist from advancing and drop its queued next item. */
  private endPlaylist(id: string) {
    const stopped = this.groups.delete(id);
    this.pending.forEach((_, k) => { if (k.startsWith(id + ">")) this.pending.delete(k); });
    return stopped;
  }

  /** Play a group's children one after another; shuffle draws a new order for every round. */
  private runPlaylist(cue: GroupCue) {
    const token = ++this.groupSeq;
    this.groups.set(cue.id, token);
    this.playlists.set(cue.id, cue);
    const alive = () => this.groups.get(cue.id) === token;
    const gap = Math.max(0, cue.gap || 0);
    let order = playlistOrder(cue.children.length, cue.mode);
    /** Start item k after `wait` seconds, shown as waiting in the active list meanwhile. */
    const queue = (k: number, wait: number) => {
      if (!alive()) return;
      if (k >= order.length) {
        if (!cue.loop || !order.length) { this.groups.delete(cue.id); return; }
        order = playlistOrder(cue.children.length, cue.mode);
        k = 0;
        wait = Math.max(wait, 0.25); // a round of instant cues must never spin
      }
      const ch = cue.children[order[k]!]!;
      const key = `${cue.id}>${ch.id}`;
      const play = async () => {
        if (!alive()) return;
        this.pending.delete(key);
        await this.execute(ch);
        const d = this.durationOf(ch);
        if (isFinite(d)) queue(k + 1, d + gap);
      };
      const total = wait + ch.preWait;
      if (total <= 0) return void play();
      this.pending.set(key, { cueId: ch.id, name: ch.name, type: ch.type, start: performance.now(), dur: total });
      this.later(total, () => { if (this.pending.has(key)) void play(); });
    };
    queue(0, 0);
  }

  private later(sec: number, fn: () => void, untracked = false) {
    if (sec <= 0) return fn();
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, sec * 1000);
    if (!untracked) this.timers.add(t);
  }

  /** Fire cue at index i, honouring pre-wait, then follow its auto-follow chain. */
  go(flat: Cue[], i: number) {
    if (this.operatorLocked) return;
    const cue = flat[i];
    if (!cue) return;
    ++this.transportGeneration;
    this.follows.clear();
    this.pending.forEach((_, k) => { if (!k.includes(">")) this.pending.delete(k); });
    this.onTx(flat.length === 1 ? { k: "fire", id: cue.id } : { k: "go", id: cue.id });
    this.advance(flat, i);
  }
  private advance(flat: Cue[], i: number) {
    this.unlock();
    const cue = flat[i];
    if (!cue) return;
    const generation = this.transportGeneration;
    const run = async () => {
      if (generation !== this.transportGeneration) return;
      if (cue.preWait > 0 && !this.pending.has(cue.id)) return;
      this.pending.delete(cue.id);
      const next = flat[i + 1];
      const follow = next && cue.follow !== "manual" ? { name: cue.name, type: cue.type, nextId: next.id, start: Infinity, dur: Math.max(0, cue.postWait) } : null;
      if (follow) this.follows.set(cue.id, follow);
      const success = await this.execute(cue);
      if (success && generation === this.transportGeneration) this.onCueStart(cue);
      if (!follow || !next) return;
      if (this.follows.get(cue.id) !== follow) return;
      if (!success || generation !== this.transportGeneration) { this.follows.delete(cue.id); return; }
      const beforePost = cue.follow === "withStart" ? 0 : this.durationOf(cue);
      if (!isFinite(beforePost)) { this.follows.delete(cue.id); return; }
      follow.start = performance.now() + beforePost * 1000;
      this.later(beforePost + follow.dur, () => {
        if (generation !== this.transportGeneration || this.follows.get(cue.id) !== follow) return;
        this.follows.delete(cue.id);
        this.advance(flat, i + 1);
      });
    };
    if (cue.preWait > 0) {
      this.pending.set(cue.id, { cueId: cue.id, name: cue.name, type: cue.type, start: performance.now(), dur: cue.preWait });
      this.later(cue.preWait, run);
    } else void run();
  }

  panic(fadeSec: number) {
    this.onTx({ k: "panic", fade: fadeSec });
    this.groups.clear();
    ++this.transportGeneration;
    this.visuals.forEach((v) => v.stop("all", fadeSec));
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.pending.clear();
    this.follows.clear();
    this.waits.clear();
    this.timedRuns.clear();
    this.stopLfos("all");
    for (const p of [...this.players.values()]) {
      if (fadeSec > 0 && !p.paused) this.fade(p, 0, fadeSec, true);
      else this.removePlayer(p.cue.id);
    }
  }

  stopCue(id: string) {
    this.onTx({ k: "stopCue", id });
    this.halt(id);
  }
  /** Stopping a playlist also stops every item in it. */
  private halt(id: string) {
    this.cancelQueued(id);
    if (this.endPlaylist(id)) this.playlists.get(id)?.children.forEach((ch) => this.halt(ch.id));
    this.visuals.forEach((v) => v.stop(id));
    this.pending.forEach((p, k) => { if (p.cueId === id) this.pending.delete(k); });
    this.stopLfos([id]);
    this.removePlayer(id);
  }

  private cancelQueued(id: string) {
    this.follows.forEach((f, k) => { if (id === "all" || k === id || f.nextId === id) this.follows.delete(k); });
    this.pending.forEach((p, k) => { if (id === "all" || p.cueId === id || k.startsWith(id + ">")) this.pending.delete(k); });
    if (id === "all") { this.waits.clear(); this.timedRuns.clear(); }
    else { this.waits.delete(id); this.timedRuns.delete(id); }
  }

  private trackRun(cue: Cue, dur: number) {
    if (!(dur > 0 && isFinite(dur))) return;
    const run = { name: cue.name, type: cue.type, start: performance.now(), dur };
    this.timedRuns.set(cue.id, run);
    this.later(dur, () => { if (this.timedRuns.get(cue.id) === run) this.timedRuns.delete(cue.id); });
  }

  snapshot(): ActiveRow[] {
    const rows: ActiveRow[] = this.visuals.flatMap((v) => v.snapshot());
    const now = performance.now();
    this.pending.forEach((p, k) =>
      rows.push({ key: "pre" + k, cueId: p.cueId, name: p.name, type: p.type, state: "pre", elapsed: (now - p.start) / 1000, duration: p.dur }),
    );
    this.follows.forEach((f, k) => {
      if (f.dur > 0 && now >= f.start) rows.push({ key: "post" + k, cueId: k, name: f.name, type: f.type, state: "post", elapsed: Math.min(f.dur, (now - f.start) / 1000), duration: f.dur });
    });
    this.players.forEach((p) => {
      let el = p.paused ? p.offset : p.offset + p.ctx.currentTime - p.startedCtx;
      const len = p.end - p.start;
      if (p.cue.loop) el %= len;
      rows.push({ key: p.cue.id, cueId: p.cue.id, name: p.cue.name, type: "audio", state: p.paused ? "paused" : "run", elapsed: el, duration: p.cue.loop ? null : len });
    });
    this.waits.forEach((w, k) =>
      rows.push({ key: "w" + k, cueId: k, name: w.name, type: "wait", state: "run", elapsed: (now - w.start) / 1000, duration: w.dur }),
    );
    this.lfos.forEach((l, k) =>
      rows.push({ key: "lfo" + k, cueId: l.cueId, name: l.name, type: "midi", state: "run", elapsed: (now - l.start) / 1000, duration: l.dur || null }),
    );
    this.timedRuns.forEach((r, k) => rows.push({ key: "timed" + k, cueId: k, name: r.name, type: r.type, state: "run", elapsed: Math.min(r.dur, (now - r.start) / 1000), duration: r.dur }));
    return rows;
  }
}

export async function listAudioOutputs(requestLabels: boolean) {
  if (requestLabels) {
    const known = (await navigator.mediaDevices.enumerateDevices()).some((d) => d.kind === "audiooutput" && d.label);
    if (!known) try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {}
  }
  const devs = await navigator.mediaDevices.enumerateDevices();
  const win = devs.filter((d) => d.kind === "audiooutput").map((d) => ({ id: d.deviceId === "default" ? "" : d.deviceId, label: d.label || tn("Ukendt udgang") }));
  return [...win, ...(await listAsio().catch(() => []))];
}
