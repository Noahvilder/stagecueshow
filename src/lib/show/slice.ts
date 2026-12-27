import { trimSpan, uid } from "./logic";
import type { AudioCue, Cue, Show } from "./types";

/** Shortest piece a cut may leave, in seconds. */
export const MIN_SLICE = 0.05;

/** Cut marks that fall inside the trimmed region, sorted, each leaving at least MIN_SLICE on both sides. */
export function cutPoints(markers: number[] | undefined, dur: number, startTime = 0, endTime = 0): number[] {
  const span = trimSpan(dur, startTime, endTime);
  const out: number[] = [];
  for (const m of [...(markers ?? [])].filter((n) => Number.isFinite(n)).sort((a, b) => a - b)) {
    const last = out[out.length - 1] ?? span.start;
    if (m - last >= MIN_SLICE && span.end - m >= MIN_SLICE) out.push(m);
  }
  return out;
}

/** Add a cut mark, keeping the list sorted and free of near-duplicates. */
export function addMarker(markers: number[] | undefined, t: number): number[] {
  const v = Math.round(t * 100) / 100;
  const list = markers ?? [];
  if (list.some((m) => Math.abs(m - v) < MIN_SLICE)) return list;
  return [...list, v].sort((a, b) => a - b);
}

/**
 * Split one audio cue at its cut marks into consecutive cues on the same file.
 * Non-destructive: the file is untouched, each piece only gets its own start and end.
 * The first piece keeps the cue's id, so stop/fade targets and timecode triggers still point at it.
 */
export function sliceCue(cue: AudioCue, dur: number, makeId: () => string = uid): AudioCue[] {
  const points = cutPoints(cue.markers, dur, cue.startTime, cue.endTime);
  if (!points.length) return [cue];
  const span = trimSpan(dur, cue.startTime, cue.endTime);
  const bounds = [span.start, ...points, span.end];
  const n = bounds.length - 1;
  const { markers: _markers, ...rest } = cue;
  return Array.from({ length: n }, (_, i) => {
    const first = i === 0, last = i === n - 1;
    const piece: AudioCue = {
      ...rest,
      id: first ? cue.id : makeId(),
      name: `${cue.name} (${i + 1}/${n})`,
      startTime: bounds[i]!,
      // The last piece keeps the original end, so "0 = end of file" survives.
      endTime: last ? cue.endTime ?? 0 : bounds[i + 1]!,
      fadeIn: first ? cue.fadeIn : 0,
      fadeOut: last ? cue.fadeOut : 0,
      preWait: first ? cue.preWait : 0,
      postWait: last ? cue.postWait : 0,
      // Each piece waits for its own GO; only the last one follows on as the original did.
      follow: last ? cue.follow : "manual",
    };
    if (!first) { delete piece.number; delete piece.tc; delete piece.click; delete piece.stikord; delete piece.notes; delete piece.monitorNotes; delete piece.monitorView; }
    return piece;
  });
}

/** Replace the cue with its pieces wherever it sits: in a song or inside a group. */
export function sliceInShow(show: Show, cueId: string, dur: number, makeId: () => string = uid): Show {
  const walk = (cues: Cue[]): Cue[] => cues.flatMap((c): Cue[] => {
    if (c.id === cueId && c.type === "audio") return sliceCue(c, dur, makeId);
    return c.type === "group" ? [{ ...c, children: walk(c.children) }] : [c];
  });
  return { ...show, songs: show.songs.map((sg) => ({ ...sg, cues: walk(sg.cues) })) };
}
