import { describe, expect, it } from "vitest";
import { emptyShow, newCue, nextStandbyIndex, parseShow } from "./logic";
import { guidedCueError, readWorkspaceMode, saveGuidedCue, workspacePlayback } from "./workspace";
import type { Cue, Show } from "./types";

describe("shared show in Pro and Teater & Skole", () => {
  it("starts new users in Simple and preserves an explicit choice", () => {
    expect(readWorkspaceMode(null)).toBe("theatre");
    expect(readWorkspaceMode("pro")).toBe("pro");
    expect(readWorkspaceMode("band")).toBe("band");
    expect(readWorkspaceMode("theatre")).toBe("theatre");
  });
  it("creates a cue in its chosen Akt/Scene without changing other scenes", () => {
    const show = { ...emptyShow(), songs: [{ id: "act1", name: "Akt 1", cues: [] }, { id: "scene2", name: "Scene 2", cues: [] }] };
    const cue = newCue("memo");
    const saved = saveGuidedCue(show, cue, false, null, "scene2");
    expect(saved.songs[0]?.cues).toEqual([]);
    expect(saved.songs[1]?.cues).toEqual([{ ...cue, number: "1" }]);
    expect(show.songs[1]?.cues).toEqual([]);
  });
  it("keeps individual audio outputs and timing in the same exportable show format", () => {
    const show = { ...emptyShow(), songs: [{ id: "scene", name: "Akt/Scene 1", cues: [] }] };
    const first = { ...newCue("audio"), outputId: "#2", channel: 3, preWait: 1.5 };
    const second = { ...newCue("audio"), outputId: "#4", channel: 7 };
    const saved = saveGuidedCue(saveGuidedCue(show, first, false, null, "scene"), second, false, first.id, "scene");
    const reopened = parseShow(JSON.stringify(saved));
    expect(reopened.songs[0]?.cues).toEqual([{ ...first, number: "1" }, { ...second, number: "2" }]);
  });
  it("edits a cue in place without moving or duplicating it", () => {
    const cue = newCue("wait");
    const show = { ...emptyShow(), songs: [{ id: "scene", name: "Scene", cues: [cue] }] };
    const updated = { ...cue, name: "Vent før entré", preWait: 2 };
    expect(saveGuidedCue(show, updated, true, null, "scene").songs[0]?.cues).toEqual([updated]);
    expect(show.songs[0]?.cues[0]?.name).toBe("Wait");
  });
  it("does not save a cue into a removed scene", () => {
    const show = emptyShow();
    expect(saveGuidedCue(show, newCue("memo"), false, null, "deleted")).toBe(show);
  });
  it("requires an audio file but accepts a pending file until final save", () => {
    const cue = newCue("audio");
    expect(guidedCueError(cue)).toBe("Select an audio file.");
    expect(guidedCueError(cue, true)).toBeNull();
  });
  it("ignores a selected cue in a different scene when inserting", () => {
    const old = newCue("memo");
    const cue = newCue("wait");
    const show = { ...emptyShow(), songs: [{ id: "one", name: "1", cues: [old] }, { id: "two", name: "2", cues: [] }] };
    const saved = saveGuidedCue(show, cue, false, old.id, "two");
    expect(saved.songs[0]?.cues).toEqual([{ ...old, number: "1" }]);
    expect(saved.songs[1]?.cues).toEqual([{ ...cue, number: "2" }]);
  });
});
describe("Classic auto-stop", () => {
  const mk = (id: string, follow: "manual" | "auto") => ({ id, type: "wait", name: id, duration: 1, follow } as unknown as Cue);
  const show = { songs: [{ id: "a", name: "A", cues: [mk("1", "auto"), mk("2", "auto")] }, { id: "b", name: "B", cues: [mk("3", "auto")] }] } as unknown as Show;
  it("stops at the last cue of each song in Classic", () => {
    expect(workspacePlayback(show, "band", true).map((c) => c.follow)).toEqual(["auto", "manual", "manual"]);
  });
  it("predicts the first GO of the next scene at an automatic-stop boundary without changing saved follows", () => {
    const playback = workspacePlayback(show, "band", true);
    expect(playback[nextStandbyIndex(playback, 1)]?.id).toBe("3");
    expect(show.songs[0]?.cues[1]?.follow).toBe("auto");
    expect(show.songs[1]?.cues[0]?.follow).toBe("auto");
  });
  it("keeps saved follows when auto-stop is off or in Advanced", () => {
    expect(workspacePlayback(show, "band", false).map((c) => c.follow)).toEqual(["auto", "auto", "auto"]);
    expect(workspacePlayback(show, "pro", true).map((c) => c.follow)).toEqual(["auto", "auto", "auto"]);
  });
});

import { speakerClock, speakerPhase } from "./workspace";
describe("speaker timer", () => {
  it("goes green, yellow, red, then over time", () => {
    expect(speakerPhase(300)).toBe("green");
    expect(speakerPhase(120)).toBe("yellow");
    expect(speakerPhase(30)).toBe("red");
    expect(speakerPhase(0)).toBe("red");
    expect(speakerPhase(-1)).toBe("over");
  });
  it("shows overtime with a plus", () => {
    expect(speakerClock(65)).toBe("1:05");
    expect(speakerClock(-12)).toBe("+0:12");
  });
});
