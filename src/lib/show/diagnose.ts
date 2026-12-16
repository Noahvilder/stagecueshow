import type { Lang } from "@/lib/site/i18n";

/** Structured hardware warning: the red bar shows `short`, "Se mere" explains it. */
export type DiagCode = "midiInGone" | "midiOutUnassigned" | "midiOutGone" | "audioOutGone";
export type Diag = { code: DiagCode; slot: string; hw?: string; cues?: string[] | undefined };
export type DiagAction = "settings" | "rescanMidi" | "rescanAudio";

type Txt = Record<Lang, string>;
type Entry = { short: Txt; what: Txt; impact: Txt; fix: Txt; action: DiagAction };

const E: Record<DiagCode, Entry> = {
  midiInGone: {
    short: "MIDI input disconnected",
    what: "The MIDI input {hw} was connected earlier, but the computer can no longer see it. The cable was unplugged, the device is off, or the USB connection dropped.",
    impact: "Pedals and MIDI controllers on this input can't trigger GO or other functions. Keyboard and mouse still work.",
    fix: "Plug the cable back in and power the device. The bar disappears on its own once it's found again.",
    action: "rescanMidi",
  },
  midiOutUnassigned: {
    short: "MIDI output not assigned",
    what: "One or more cues send to {slot}, but no physical MIDI port is assigned to {slot} on this computer.",
    impact: "The show runs, but MIDI messages in these cues are not sent (e.g. lighting or mixer changes).",
    fix: "Open Settings → Numbered outputs and pick the MIDI port {slot} should use. It's saved on this computer, so you only do it once.",
    action: "settings",
  },
  midiOutGone: {
    short: "MIDI output missing",
    what: "{slot} is set to the port {hw}, but that port isn't present on the computer right now.",
    impact: "MIDI messages to {slot} are not sent until the port is back.",
    fix: "Connect the MIDI interface (or start LoopMIDI) and press Scan. On a new computer, pick the right port for {slot} in Settings.",
    action: "rescanMidi",
  },
  audioOutGone: {
    short: "Audio output missing",
    what: "Audio cues play to {slot}, but the sound card/output it points to isn't present right now.",
    impact: "Audio from these cues goes to the default output instead – or not to the PA at all.",
    fix: "Connect the sound card/desk and press Scan devices. On a new computer, pick the right output for {slot} in Settings.",
    action: "rescanAudio",
  },
};

const UI: Record<string, Txt> = {
  more: "See more",
  title: "What's wrong?",
  what: "Problem",
  impact: "Impact",
  fix: "Fix",
  settings: "Open Settings",
  rescanMidi: "Rescan MIDI",
  rescanAudio: "Rescan audio devices",
  close: "Close",
};

const fill = (s: string, d: Diag) => s.replaceAll("{slot}", d.slot).replaceAll("{hw}", d.hw ?? d.slot);
export const diagUi = (k: keyof typeof UI, l: Lang) => UI[k]![l];
export const diagShort = (d: Diag, l: Lang) => `${E[d.code].short[l]}: ${d.slot}${d.hw && d.code !== "midiInGone" ? ` – ${d.hw}` : ""}`;
export function explain(d: Diag, l: Lang) {
  const e = E[d.code];
  return { what: fill(e.what[l], d), impact: fill(e.impact[l], d), fix: fill(e.fix[l], d), action: e.action };
}
