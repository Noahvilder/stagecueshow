import { tn, loc } from "@/lib/show/appI18n";
/** ASIO bridge (Windows app only): Web Audio renders all channels, an AudioWorklet taps them
 * and streams interleaved PCM to the Rust ASIO stream, so every interface channel is usable. */
type Inv = (cmd: string, args?: unknown) => Promise<unknown>;
const tauri = (): Inv | null => {
  const t = (globalThis as unknown as { __TAURI_INTERNALS__?: { invoke: Inv } }).__TAURI_INTERNALS__;
  return t ? t.invoke.bind(t) : null;
};

export const ASIO_PREFIX = "asio:";
export const isAsio = (id: string) => id.startsWith(ASIO_PREFIX);

export async function listAsio(): Promise<{ id: string; label: string }[]> {
  const inv = tauri();
  if (!inv) return [];
  const names = ((await inv("asio_list").catch(() => [])) as string[]) ?? [];
  return names.map((n) => ({ id: ASIO_PREFIX + n, label: `ASIO · ${n}` }));
}

export async function openAsio(id: string): Promise<{ channels: number; rate: number }> {
  const inv = tauri();
  if (!inv) throw new Error(tn("ASIO virker kun i Windows-appen"));
  return (await inv("asio_open", { name: id.slice(ASIO_PREFIX.length) })) as { channels: number; rate: number };
}

export type AsioBridge = AudioWorkletNode;

/** Safety buffer choices: smaller = tighter timing, larger = survives a busy PC without dropouts. */
export const ASIO_PRESETS = loc([
  { ms: 20, label: "Lav forsinkelse (20 ms)" },
  { ms: 40, label: "Normal (40 ms)" },
  { ms: 80, label: "Sikker (80 ms)" },
  { ms: 160, label: "Meget sikker (160 ms)" },
] as const, ["label"]);
export const ASIO_DEFAULT_MS = 40;
const LATENCY_KEY = "stagecue.asio.ms";
export const clampAsioMs = (ms: number) => (Number.isFinite(ms) ? Math.max(10, Math.min(200, Math.round(ms))) : ASIO_DEFAULT_MS);
/** Frames per packet from the webview: small packets for low delay, larger ones cost less CPU. */
export const asioChunk = (ms: number) => (ms <= 20 ? 256 : ms <= 40 ? 512 : 1024);
/** The buffer is a property of this PC's interface, so it is remembered per computer, not in the show. */
export const savedAsioLatency = () => {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(LATENCY_KEY);
  return v === null ? ASIO_DEFAULT_MS : clampAsioMs(Number(v));
};

export async function setAsioLatency(ms: number, bridges: AsioBridge[] = []) {
  const v = clampAsioMs(ms);
  if (typeof localStorage !== "undefined") localStorage.setItem(LATENCY_KEY, String(v));
  bridges.forEach((b) => b.port.postMessage({ f: asioChunk(v) }));
  await tauri()?.("asio_config", { targetMs: v }).catch(() => {});
}

export interface AsioStatus { name: string; channels: number; rate: number; target_ms: number; queued_ms: number; underruns: number; error: string | null }
/** Live state of the open ASIO driver; null in the browser or when no ASIO output is in use. */
export async function asioStatus(): Promise<AsioStatus | null> {
  const inv = tauri();
  if (!inv) return null;
  return ((await inv("asio_status").catch(() => null)) as AsioStatus | null) ?? null;
}
export async function closeAsio() { await tauri()?.("asio_close").catch(() => {}); }

/** One-line health summary for the audio settings. */
export function asioHealth(s: AsioStatus): { ok: boolean; text: string } {
  const base = tn("{0} · {1} kHz · {2} kanaler · buffer {3} ms", s.name, (s.rate / 1000).toFixed(s.rate % 1000 ? 1 : 0), s.channels, s.queued_ms);
  if (s.error) return { ok: false, text: tn("{0} · driverfejl: {1}", base, s.error) };
  if (s.underruns > 0) return { ok: false, text: tn("{0} · {1} udfald – vælg en større buffer", base, s.underruns) };
  return { ok: true, text: tn("{0} · ingen udfald", base) };
}

const WORKLET = `class B extends AudioWorkletProcessor{constructor(o){super();this.n=o.processorOptions.ch;this.f=o.processorOptions.f||512;this.b=new Float32Array(this.f*this.n);this.i=0;this.port.onmessage=e=>{const f=e.data&&e.data.f;if(f&&f!==this.f){this.f=f;this.b=new Float32Array(f*this.n);this.i=0}}}
process(inp){const x=inp[0]||[],n=this.n;for(let s=0;s<128;s++){const o=this.i*n;for(let c=0;c<n;c++){const ch=x[c];this.b[o+c]=ch?ch[s]:0}if(++this.i===this.f){this.port.postMessage(this.b.buffer,[this.b.buffer]);this.b=new Float32Array(this.f*n);this.i=0}}return true}}
registerProcessor('asio-bridge',B)`;

/** Node to connect the master bus to; its audio goes to ASIO, never to the Windows speakers. */
export async function asioBridge(ctx: AudioContext, channels: number): Promise<AsioBridge> {
  const inv = tauri();
  if (!inv) throw new Error(tn("ASIO virker kun i Windows-appen"));
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  const n = Math.max(1, Math.min(32, channels));
  const node = new AudioWorkletNode(ctx, "asio-bridge", {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    channelCount: n, channelCountMode: "explicit", channelInterpretation: "discrete",
    processorOptions: { ch: channels, f: asioChunk(savedAsioLatency()) },
  });
  node.port.onmessage = (e) => { void inv("asio_push", new Uint8Array(e.data as ArrayBuffer)).catch(() => {}); };
  node.connect(ctx.destination); // outputs silence; keeps the graph rendering
  return node;
}
