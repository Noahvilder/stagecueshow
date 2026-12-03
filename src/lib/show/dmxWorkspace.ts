import type { Cue, DmxCue, Show } from "./types";
import { universeCount } from "./dmx";

/** Full snapshots include zero levels so a recorded blackout remains a scene. */
export function captureDmx(levels: ArrayLike<number>, full: boolean, universes = 1, previous: DmxCue["values"] = []): DmxCue["values"] {
  const values: DmxCue["values"] = [];
  const labels = new Map(previous.map((value) => [value.ch, value.label]));
  for (let ch = 1; ch <= universeCount({ universes }) * 512; ch++) {
    const v = Math.max(0, Math.min(255, Math.round(levels[ch] ?? 0)));
    if (full || v > 0) { const label = labels.get(ch); values.push({ ch, v, ...(label ? { label } : {}) }); }
  }
  return values;
}

/** Preserve groups, other cue types and show data; editing is disabled while locked. */
export function editDmxCue(show: Show, id: string, patch: Partial<DmxCue>, locked: boolean): Show {
  if (locked) return show;
  const edit = (cue: Cue): Cue => {
    if (cue.type === "group") return { ...cue, children: cue.children.map(edit) };
    return cue.type === "dmx" && cue.id === id ? { ...cue, ...patch, id: cue.id, type: "dmx" } : cue;
  };
  return { ...show, songs: show.songs.map((song) => ({ ...song, cues: song.cues.map(edit) })) };
}