import { deepCues, ensureNumbers, uid } from "./logic";
import type { Cue, Show } from "./types";

/** Reuse media references, but give the copy and all nested cues/messages independent identities. */
export function duplicateCue(show: Show, cueId: string): { show: Show; id: string } | null {
  show = ensureNumbers(show);
  const source = deepCues(show.songs.flatMap((song) => song.cues)).find((cue) => cue.id === cueId);
  if (!source) return null;
  const ids = new Map(deepCues([source]).map((cue) => [cue.id, uid()]));
  const clone = (cue: Cue): Cue => {
    const copy = structuredClone(cue);
    copy.id = ids.get(cue.id)!;
    delete copy.number;
    delete copy.orderOk;
    if (copy.type === "group") copy.children = copy.children.map(clone);
    if (copy.type === "midi") copy.messages = copy.messages.map((message) => ({ ...message, id: uid() }));
    if (copy.type === "fade" || copy.type === "stop" || copy.type === "pause") copy.target = ids.get(copy.target) ?? copy.target;
    return copy;
  };
  const copy = clone(source);
  copy.name = `${source.name} (copy)`;
  const insert = (cues: Cue[]): Cue[] => cues.flatMap((cue) => {
    if (cue.id === cueId) return [cue, copy];
    return [cue.type === "group" ? { ...cue, children: insert(cue.children) } : cue];
  });
  return { show: ensureNumbers({ ...ensureNumbers(show), songs: show.songs.map((song) => ({ ...song, cues: insert(song.cues) })) }), id: copy.id };
}