import { describe, expect, it } from "vitest";
import { newCue, emptyShow } from "./logic";
import { addMarker, cutPoints, sliceCue, sliceInShow } from "./slice";
import type { AudioCue, Cue } from "./types";

const audio = (patch: Partial<AudioCue> = {}): AudioCue => ({ ...newCue("audio"), name: "Intro", fileId: "f", fileName: "intro.wav", ...patch } as AudioCue);
const ids = () => { let n = 0; return () => `new${++n}`; };

describe("cut marks", () => {
  it("keeps marks sorted and ignores one placed on top of another", () => {
    expect(addMarker([10], 4)).toEqual([4, 10]);
    expect(addMarker([4, 10], 4.02)).toEqual([4, 10]);
  });
  it("only cuts inside the trimmed part of the file", () => {
    expect(cutPoints([1, 5, 9], 10, 2, 8)).toEqual([5]);
  });
});

describe("cutting a sound cue", () => {
  it("splits a 30 second file with marks at 10 and 20 into three cues that cover it without gaps", () => {
    const parts = sliceCue(audio({ markers: [20, 10] }), 30, ids());
    expect(parts.map((p) => [p.startTime, p.endTime])).toEqual([[0, 10], [10, 20], [20, 0]]);
    expect(parts.map((p) => p.name)).toEqual(["Intro (1/3)", "Intro (2/3)", "Intro (3/3)"]);
    expect(parts.every((p) => p.fileId === "f" && p.markers === undefined)).toBe(true);
  });
  it("keeps the original id on the first piece and gives the rest new ones", () => {
    const cue = audio({ markers: [5] });
    expect(sliceCue(cue, 10, ids()).map((p) => p.id)).toEqual([cue.id, "new1"]);
  });
  it("respects the existing start and end trim", () => {
    const parts = sliceCue(audio({ startTime: 2, endTime: 8, markers: [5] }), 10, ids());
    expect(parts.map((p) => [p.startTime, p.endTime])).toEqual([[2, 5], [5, 8]]);
  });
  it("cuts cleanly: fades and waits stay at the outer ends, and each piece waits for its own GO", () => {
    const parts = sliceCue(audio({ markers: [5], fadeIn: 2, fadeOut: 3, preWait: 1, postWait: 4, follow: "afterEnd", number: "7", tc: "00:00:10:00" }), 10, ids());
    expect(parts.map((p) => [p.fadeIn, p.fadeOut, p.preWait, p.postWait, p.follow])).toEqual([[2, 0, 1, 0, "manual"], [0, 3, 0, 4, "afterEnd"]]);
    expect([parts[1]!.number, parts[1]!.tc]).toEqual([undefined, undefined]);
    expect(parts[0]!.number).toBe("7");
  });
  it("leaves a cue without usable marks untouched", () => {
    const cue = audio({ markers: [0, 10] });
    expect(sliceCue(cue, 10)).toEqual([cue]);
  });
  it("replaces the cue in place, also inside a group, and leaves other cues alone", () => {
    const cue = audio({ markers: [5] }); const memo = newCue("memo");
    const show = { ...emptyShow(), songs: [{ id: "s", name: "S", cues: [memo, { ...newCue("group"), children: [cue] } as Cue] }] };
    const out = sliceInShow(show, cue.id, 10, ids());
    const group = out.songs[0]!.cues[1]!;
    expect(out.songs[0]!.cues[0]).toBe(memo);
    expect(group.type === "group" && group.children.map((c) => c.id)).toEqual([cue.id, "new1"]);
  });
});
