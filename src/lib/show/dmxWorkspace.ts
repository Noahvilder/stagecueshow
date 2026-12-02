import type { Cue, DmxCue, Show } from "./types";

/** Full snapshots include zero levels so a recorded blackout remains a scene. */
export function captureDmx(levels: ArrayLike<number>, full: boolean, universes = 1): DmxCue["values"] {
  const values: DmxCue["values"] = [];
  for (let ch = 1; ch <= universes * 512; ch++) {
    const v = Math.max(0, Math.min(255, Math.round(levels[ch] ?? 0)));
    if (full || v > 0) values.push({ ch, v });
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