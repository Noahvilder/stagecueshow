import type { Cue, Show } from "./types";
import { activeDmxAddress } from "./dmx";
import { normalizeProjection, pixelPatchErrors } from "./projection";
import { isAsio } from "./asio";
import { isPlaylist } from "./logic";

export type PreflightCode = "empty" | "noFile" | "fileMissing" | "badTarget" | "noTarget" | "oscIncomplete" | "midiEmpty" | "dmxUniverse" | "asioMissing" | "playlistStuck" | "pixelPatch";
export interface PreflightIssue { code: PreflightCode; cueId?: string; cueName?: string; text: string }

const TEXT: Record<PreflightCode, string> = {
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
  playlistStuck: "Playlisten går i stå: et nummer med loop slutter aldrig",
};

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
  return out;
}
