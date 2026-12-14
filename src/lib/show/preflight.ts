import type { Cue, Show } from "./types";
import { loc } from "@/lib/show/appI18n";
import { activeDmxAddress } from "./dmx";
import { fixtureIssues } from "./fixtures";
import { normalizeProjection, pixelPatchErrors } from "./projection";
import { isAsio } from "./asio";
import { cueNum, isPlaylist, numberBetween } from "./logic";

export type PreflightCode = "empty" | "noFile" | "fileMissing" | "badTarget" | "noTarget" | "oscIncomplete" | "midiEmpty" | "dmxUniverse" | "asioMissing" | "playlistStuck" | "pixelPatch" | "numberOrder" | "fixtureRange" | "fixtureOverlap";
export interface PreflightIssue { code: PreflightCode; cueId?: string; cueName?: string; text: string; /** Untranslated extra, e.g. the two cue numbers. */ detail?: string }

const TEXT: Record<PreflightCode, string> = loc({
  pixelPatch: "Video til DMX: ugyldige eller overlappende kanaler",
  empty: "Showet har ingen cues",
  noFile: "Cue uden mediefil",
  fileMissing: "Mediefilen findes ikke på denne computer",
  badTarget: "Peger på et cue, der ikke findes længere",
  noTarget: "Intet mål valgt",
  oscIncomplete: "OSC mangler adresse, IP eller port",
  midiEmpty: "MIDI-cue uden beskeder",
  dmxUniverse: "Lys-cue bruger et univers, der ikke er slået til",
  asioMissing: "Bruger en ASIO-udgang, som ikke findes på denne computer",
  numberOrder: "Cue-nummeret er højere end det næste cues nummer",
  fixtureRange: "Lampen ligger uden for de universer, der er slået til",
  fixtureOverlap: "Lampen bruger de samme kanaler som en anden lampe",
  playlistStuck: "Playlisten går i stå: et nummer med loop slutter aldrig",
});

/** Walk every cue in the show, including cues inside groups. */
export function allCues(show: Show): Cue[] {
  const out: Cue[] = [];
  const walk = (l: Cue[]) => l.forEach((c) => { out.push(c); if (c.type === "group") walk(c.children); });
  show.songs.forEach((s) => walk(s.cues));
  return out;
}

/** What this computer can play on: the outputs it has, and how numbered outputs map to them. */
export interface PreflightEnv { audioOutputs: string[]; resolveAudio?: (id: string) => string }

/** Static show check before going live. `missingFileIds` = audio files not found locally. */
export function preflight(show: Show, missingFileIds: string[], env?: PreflightEnv): PreflightIssue[] {
  const cues = allCues(show);

  const ids = new Set(cues.map((c) => c.id));
  const missing = new Set(missingFileIds);
  const out: PreflightIssue[] = [];
  if (!cues.length) out.push({ code: "empty", text: TEXT.empty });
  for (const error of pixelPatchErrors(normalizeProjection(show.projection), show.dmx)) out.push({ code: "pixelPatch", text: `${TEXT.pixelPatch}: ${error}` });
  for (const f of fixtureIssues(show.dmx)) out.push({ code: f.code === "overlap" ? "fixtureOverlap" : "fixtureRange", cueName: f.name, text: f.code === "overlap" ? TEXT.fixtureOverlap : TEXT.fixtureRange });
  const add = (code: PreflightCode, c: Cue) => out.push({ code, cueId: c.id, cueName: c.name, text: TEXT[code] });
  for (const c of cues) {
    if (c.type === "audio" && env) {
      const raw = c.outputId || show.paOut || "";
      const hw = env.resolveAudio ? env.resolveAudio(raw) : raw;
      if (isAsio(hw) && !env.audioOutputs.includes(hw)) add("asioMissing", c);
    }
    if (c.type === "group" && isPlaylist(c) && c.children.some((k, i) => k.type === "audio" && k.loop && (c.loop || i < c.children.length - 1))) add("playlistStuck", c);
    if (c.type === "audio" || c.type === "video" || c.type === "image") { if (!c.fileId) add("noFile", c); else if (missing.has(c.fileId)) add("fileMissing", c); }
    else if (c.type === "fade" || c.type === "stop" || c.type === "pause") {
      if (!c.target) add("noTarget", c); else if (c.target !== "all" && !ids.has(c.target)) add("badTarget", c);
    } else if (c.type === "osc") { if (!c.address || !c.host || !c.port) add("oscIncomplete", c); }
    else if (c.type === "midi") { if (!c.messages.length) add("midiEmpty", c); }
    else if (c.type === "dmx") { if (c.values.some((v) => !activeDmxAddress(v.ch, show.dmx))) add("dmxUniverse", c); }
  }
  for (const o of numberOrderIssues(show)) out.push({ code: "numberOrder", cueId: o.cue.id, cueName: o.cue.name, text: TEXT.numberOrder, detail: `${o.cue.number} → ${o.next.number}` });
  return out;
}

export interface OrderIssue { cue: Cue; next: Cue; /** A single renumbering that restores the order, when one exists. */ fix?: { id: string; name: string; number: string } }

/** Acceptance applies only to this exact pair and its current numbers. */
export const numberOrderKey = (cue: Cue, next: Cue): string => JSON.stringify([cue.number, next.id, next.number]);

/** Places where a cue has a higher number than the cue after it, unless that was accepted as intended. */
export function numberOrderIssues(show: Show): OrderIssue[] {
  const list = show.songs.flatMap((s) => s.cues).filter((c) => !Number.isNaN(cueNum(c)));
  const used = new Set(list.map((c) => c.number!));
  const out: OrderIssue[] = [];
  list.forEach((cue, i) => {
    const next = list[i + 1];
    if (!next || !(cueNum(cue) > cueNum(next)) || cue.orderOk === numberOrderKey(cue, next)) return;
    const before = i > 0 ? cueNum(list[i - 1]!) : 0;
    const after = list[i + 2];
    const a = numberBetween(before, cueNum(next), used);
    const b = a ? null : (!after || cueNum(cue) < cueNum(after)) ? numberBetween(cueNum(cue), after ? cueNum(after) : undefined, used) : null;
    out.push({ cue, next, ...(a ? { fix: { id: cue.id, name: cue.name, number: a } } : b ? { fix: { id: next.id, name: next.name, number: b } } : {}) });
  });
  return out;
}
