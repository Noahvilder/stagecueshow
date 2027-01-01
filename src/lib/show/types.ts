import type { ProjectionSettings } from "./projection";
/** What happens to the NEXT cue after this one fires. */
export type Follow = "manual" | "withStart" | "afterEnd";
export type MidiKind = "noteon" | "noteoff" | "cc" | "pc" | "polyat" | "chanat" | "pitchbend" | "start" | "stop" | "continue" | "clock" | "lfo";
export type LfoShape = "sine" | "triangle" | "sawUp" | "sawDown" | "square" | "random";
/** A CC that keeps moving between `min` and `max`: `period` is seconds per cycle, `duration` seconds to run (0 = until stopped), optional `endValue` (0–127) sent when it ends or stops. */
export interface MidiLfo { shape: LfoShape; min: number; max: number; period: number; duration: number; endValue?: number }

export interface MidiMsg {
  id: string;
  port: string;
  kind: MidiKind;
  channel: number;
  data1: number;
  data2: number;
  /** Only for kind "lfo"; `data1` is the CC number. */
  lfo?: MidiLfo;
}

interface Base {
  id: string;
  name: string;
  follow: Follow;
  preWait: number;
  postWait: number;
  color?: string;
  notes?: string;
  /** Short trigger phrase: when to press GO for this cue. */
  stikord?: string;
  /** Cue number, decimals allowed ("1.5"). Stored on the cue and never changed by moving it. */
  number?: string;
  /** Exact cue-number pair accepted as intended (numberOrderKey). */
  orderOk?: string;
  /** Script/manuscript reference. */
  ref?: string;
  monitorNotes?: Record<string, string>;
  /** What each stage monitor shows from this cue on ("" = every monitor without its own entry); absent = keep the earlier choice. */
  monitorView?: Record<string, MonitorViewSet>;
  /** Fire this cue when incoming timecode reaches HH:MM:SS:FF. */
  tc?: string;
  /** Tempo map of a generated click track (shown live on the drummer monitor). */
  click?: ClickInfo;
}
export interface ClickInfo { meter: string; bars: number; startBpm: number; endBpm: number; holdBars?: number }

export type AudioCue = Base & {
  type: "audio";
  fileId: string | null;
  fileName: string;
  volume: number;
  pan: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
  outputId: string;
  /** First output channel (1-based) of a stereo pair on multichannel interfaces. Empty = 1/2. */
  channel?: number;
  /** Send mono to one channel only. */
  mono?: boolean;
  /** Trim start in seconds (0 = file start). */
  startTime?: number;
  /** Trim end in seconds (0 = file end). */
  endTime?: number;
  /** Cut marks in file seconds; "cut" turns the cue into one cue per piece. */
  markers?: number[];
  /** Mini-mixer: input trim in dB before the fader. */
  trim?: number;
  /** Low-cut (high-pass) on at 80 Hz. */
  hpf?: boolean;
  /** 3-band EQ gains in dB, mid frequency in Hz. */
  eqLow?: number;
  eqMid?: number;
  eqMidFreq?: number;
  eqHigh?: number;
};
export type MidiCue = Base & { type: "midi"; messages: MidiMsg[] };
/** Local visual media, displayed in the manually opened projector window. */
export type VisualCue = Base & {
  type: "video" | "image";
  fileId: string | null;
  fileName: string;
  fadeIn: number;
  fadeOut: number;
  /** Images: seconds on screen; zero holds until replaced or stopped. */
  duration: number;
  loop: boolean;
  fit: "contain" | "cover";
  muted: boolean;
  volume: number;
  outputId: string;
  /** Which display window shows it; absent = display 1. */
  screen?: 1 | 2;
};
export type OscCue = Base & { type: "osc"; host: string; port: number; address: string; args: string };
export type FadeCue = Base & {
  type: "fade";
  target: string;
  volume: number;
  duration: number;
  stopAfter: boolean;
};
export type StopCue = Base & { type: "stop"; target: string; duration: number };
export type PauseCue = Base & { type: "pause"; target: string };
export type WaitCue = Base & { type: "wait"; duration: number };
export type MemoCue = Base & { type: "memo"; text: string };
/** Light cue: target levels (0-255) per DMX channel, faded over `fade` seconds. */
/** `ch` is an absolute address: (universe index - 1) * 512 + channel, so universe 1 keeps channels 1-512. */
export type DmxCue = Base & { type: "dmx"; fade: number; values: { ch: number; v: number; label?: string }[]; full?: boolean };
/** `universe` is the first universe on the wire; `universes` (1-10) is how many consecutive ones are sent. */
export interface DmxSettings { protocol: "artnet" | "sacn"; host: string; universe: number; hz: number; universes?: number }
export type FixtureKind = "dimmer" | "red" | "green" | "blue" | "white" | "amber" | "uv" | "strobe" | "pan" | "tilt" | "other";
/** Lamp type: what each of its consecutive DMX channels does. Generic types are built in (fixtures.ts); these are the show's own. */
export interface FixtureProfile { id: string; name: string; channels: { name: string; kind: FixtureKind }[] }
/** One lamp on the rig. `address` is the absolute address of its first channel (see DmxCue). */
export interface Fixture { id: string; name: string; profileId: string; address: number }

/** Group: "parallel" (default) fires all children on GO; "sequence" and "shuffle" play them one after another as a playlist. */
export type GroupCue = Base & {
  type: "group";
  children: Cue[];
  mode?: "parallel" | "sequence" | "shuffle";
  /** Playlist only: start again after the last item. */
  loop?: boolean;
  /** Playlist only: seconds of silence between items. */
  gap?: number;
};

export type Cue = AudioCue | VisualCue | MidiCue | OscCue | FadeCue | StopCue | PauseCue | WaitCue | MemoCue | DmxCue | GroupCue;
export type CueType = Cue["type"];

/** Soundboard pad: an audio cue fired outside the cue list, with its own output. */
export type CartPad = AudioCue & { color?: string; key?: string };

export interface Song {
  id: string;
  name: string;
  cues: Cue[];
  /** Quarter-note tempo and meter for the concert workspace's visual pulse. */
  bpm?: number;
  meter?: string;
}

export interface Show {
  version: 1;
  name: string;
  panicFade: number;
  typeColors: Partial<Record<CueType, string>>;
  songs: Song[];
  /** Cue numbers are stored on every cue (see ensureNumbers); absent on shows from before fixed numbers. */
  numbered?: boolean;
  /** Soundboard (cart) pads for jingles and effects. */
  cart?: CartPad[];
  monitors?: MonitorProfile[];
  /** Shared label in the stage monitor footer, e.g. Scene, Song or Act. */
  monitorNextLabel?: string;
  /** DMX (Art-Net/sACN) output and channel names. */
  /** `fixtures` are the lamps patched in this show and `profiles` its own lamp types; both only name and group channels, cues still store plain levels. */
  dmx?: DmxSettings & { names?: Record<number, string>; profiles?: FixtureProfile[]; fixtures?: Fixture[] };
  /** Per-display mapping; test patterns and live pixel arming are never saved. */
  projection?: ProjectionSettings;
  /** Friendly names for hardware ports, travels with the show. */
  ioAliases?: { audio?: Record<string, string>; midi?: Record<string, string> };
  /** Per cue type: starting values for newly created cues. */
  cueDefaults?: Partial<Record<CueType, Record<string, unknown>>>;
  /** Numbered outputs ("Lyd 1", "MIDI 2"): cues point at the number, each PC picks the hardware. */
  /** Window layout of the pult, so it follows the show to another PC. */
  /** Default PA output for cues with no output chosen (slot "#1" or hardware id). */
  paOut?: string;
  paCh?: number;
  /** Pre-listen (PFL) output and first channel. */
  pflOut?: string;
  pflCh?: number;
  layout?: { wins?: Record<string, unknown>; snap?: string; goGuard?: number; timeMode?: string; timeFmt?: string; noteSize?: number; pedals?: unknown };
  /** fileId → file name inside the project folder's audio sub-folder. */
  audioFiles?: Record<string, string>;
  patch?: { audio?: { alias: string; hw: string; hwLabel?: string }[]; midi?: { alias: string; hw: string; hwLabel?: string }[] };
  /** "Only show patch": cue pickers list the numbered outputs only, not the raw hardware. */
  patchOnly?: boolean;
}

/** Parts of a stage monitor screen; a missing key means shown, `blank` means a black screen. */
export interface MonitorViewSet { text?: boolean; go?: boolean; next?: boolean; header?: boolean; blank?: boolean; followShared?: boolean }

export interface MonitorProfile {
  id: string;
  name: string;
  /** Old shows only: the fixed layouts were replaced by the per-cue monitorView and are ignored. */
  mode?: "lyrics" | "hud";
}

export function ioName(hw: string, alias?: string): string {
  const a = alias?.trim();
  return a ? `${a} (${hw})` : hw;
}
