/** Built-in demo show: a few ready cues with synthesized sound, so a new user can press GO right away. */
import { emptyShow, newCue, uid } from "./logic";
import type { AudioCue, Cue, DmxCue, FadeCue, MemoCue, Show, StopCue } from "./types";

export type DemoTone = "music" | "bell" | "finale";
export const DEMO_RATE = 32000;
const FILES: Record<DemoTone, string> = { music: "demo-intro.wav", bell: "demo-doorbell.wav", finale: "demo-final-chord.wav" };
/** Demo texts: [Danish, English]. Danish for the Danish console, English for every other language. */
const TEXT = {
  show: ["Demo-show", "Demo show"], opening: ["Åbning", "Opening"], finale: ["Finale", "Finale"],
  music: ["Intro-musik", "Intro music"], bell: ["Dørklokke", "Doorbell"], chord: ["Slut-akkord", "Final chord"],
  welcome: ["Velkommen til demo-showet", "Welcome to the demo show"],
  welcomeText: ["Tryk GO eller mellemrum for at køre det næste cue. Showet er dit – ret, flyt og slet løs.", "Press GO or the space bar to run the next cue. The show is yours – edit, move and delete freely."],
  lightsUp: ["Scenelys op", "Stage lights up"], blackout: ["Blackout", "Blackout"], fadeOut: ["Fade musik ud", "Fade music out"], stopAll: ["Stop alt", "Stop everything"],
  front: ["Front", "Front"], red: ["Rød", "Red"], green: ["Grøn", "Green"], blue: ["Blå", "Blue"],
  c1: ["Når publikum sidder", "When the audience is seated"], c2: ["Når musikken er i gang", "Once the music is playing"], c3: ["Det ringer på døren", "The doorbell rings"],
  c4: ["Skuespillerne går ind", "The actors enter"], c5: ["Sidste replik", "Last line"], c6: ["Efter akkorden", "After the chord"],
} satisfies Record<string, [string, string]>;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const TAU = Math.PI * 2;

/** Mono samples (-1..1) for one demo sound. Pure maths, so it needs no audio hardware. */
export function renderTone(tone: DemoTone, rate = DEMO_RATE): Float32Array {
  if (tone === "music") {
    // Am – F – C – G, four seconds each; loops seamlessly because every chord fades in and out.
    const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
    const per = 4 * rate, out = new Float32Array(per * chords.length);
    chords.forEach((ch, ci) => {
      for (let i = 0; i < per; i++) {
        const t = i / rate, env = Math.min(1, t / 0.6, (4 - t) / 0.6);
        let v = 0;
        for (const n of ch) v += Math.sin(TAU * hz(n) * t) * 0.16 + Math.sin(TAU * hz(n) * 2 * t) * 0.04;
        const step = Math.floor(t * 2), st = t * 2 - step, pn = ch[step % ch.length]! + 12;
        v += Math.sin(TAU * hz(pn) * t) * Math.exp(-st * 5) * 0.14;
        out[ci * per + i] = v * env;
      }
    });
    return out;
  }
  if (tone === "bell") {
    const out = new Float32Array(Math.floor(2.6 * rate));
    for (const [n, at] of [[76, 0], [72, 0.7]] as const) {
      for (let i = Math.floor(at * rate); i < out.length; i++) {
        const t = i / rate - at;
        out[i] = out[i]! + (Math.sin(TAU * hz(n) * t) + 0.4 * Math.sin(TAU * hz(n) * 2.76 * t)) * Math.exp(-t * 2.4) * 0.32;
      }
    }
    return out;
  }
  const out = new Float32Array(4 * rate);
  [48, 55, 60, 64, 67, 72].forEach((n, k) => {
    const at = k * 0.09;
    for (let i = Math.floor(at * rate); i < out.length; i++) {
      const t = i / rate - at;
      out[i] = out[i]! + (Math.sin(TAU * hz(n) * t) + 0.3 * Math.sin(TAU * hz(n) * 2 * t)) * Math.min(1, t / 0.01) * Math.exp(-t * 0.9) * 0.11;
    }
  });
  return out;
}

/** 16-bit mono WAV file. */
export function wavBlob(samples: Float32Array, rate = DEMO_RATE): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const w = (o: number, str: string) => [...str].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); w(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([view], { type: "audio/wav" });
}

/** The demo cue list. `files` maps each demo sound to its stored audio id. */
export function demoShow(files: Record<DemoTone, string>, lang = "da"): Show {
  const t = (k: keyof typeof TEXT) => TEXT[k][lang === "da" ? 0 : 1];
  const audio = (tone: DemoTone, name: string, p: Partial<AudioCue>): AudioCue =>
    ({ ...(newCue("audio") as AudioCue), name, fileId: files[tone], fileName: FILES[tone], ...p });
  const light = (name: string, fade: number, v: [number, number, number, number], stikord: string): DmxCue =>
    ({ ...(newCue("dmx") as DmxCue), name, fade, stikord, values: [{ ch: 1, v: v[0], label: t("front") }, { ch: 2, v: v[1], label: t("red") }, { ch: 3, v: v[2], label: t("green") }, { ch: 4, v: v[3], label: t("blue") }] });
  const music = audio("music", t("music"), { volume: -6, fadeIn: 2, loop: true, stikord: t("c1") });
  const opening: Cue[] = [
    { ...(newCue("memo") as MemoCue), name: t("welcome"), text: t("welcomeText") },
    music,
    light(t("lightsUp"), 3, [255, 180, 60, 20], t("c2")),
    audio("bell", t("bell"), { stikord: t("c3") }),
    { ...(newCue("fade") as FadeCue), name: t("fadeOut"), target: music.id, volume: -60, duration: 4, stopAfter: true, stikord: t("c4") },
  ];
  const finale: Cue[] = [
    audio("finale", t("chord"), { stikord: t("c5") }),
    light(t("blackout"), 2, [0, 0, 0, 0], t("c6")),
    { ...(newCue("stop") as StopCue), name: t("stopAll"), target: "all", duration: 1 },
  ];
  return { ...emptyShow(), name: t("show"), songs: [{ id: uid(), name: t("opening"), cues: opening }, { id: uid(), name: t("finale"), cues: finale }] };
}

/** Renders the demo sounds, stores them on this device and returns the finished show. */
export async function createDemoShow(put: (id: string, blob: Blob) => Promise<void>, lang = "da"): Promise<Show> {
  const files = { music: uid(), bell: uid(), finale: uid() } satisfies Record<DemoTone, string>;
  for (const t of Object.keys(files) as DemoTone[]) await put(files[t], wavBlob(renderTone(t)));
  return demoShow(files, lang);
}
