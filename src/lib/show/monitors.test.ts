import { describe, expect, it } from "vitest";
import { defaultMonitors, monitorBody, monitorChanges, monitorIndex, nextMonitorChange, readWallPrefs, removeMonitor } from "./monitors";
import { emptyShow, ensureNumbers, newCue, parseShow } from "./logic";

describe("personal monitors", () => {
  it("creates the default stage roles", () => { expect(defaultMonitors().map((m) => m.name)).toEqual(["Lead singer", "Guitar", "Bass", "Keys", "Drums", "Lighting / Tech"]); });
  it("shows only the selected musician's notes", () => { expect(monitorBody({ notes: "Fælles", monitorNotes: { bass: "Drop-D", singer: "Syng" } }, "bass")).toBe("Drop-D"); });
  it("falls back to common memo and notes for empty personal notes", () => { expect(monitorBody({ text: "Stop", notes: "Alle", monitorNotes: { bass: "  " } }, "bass")).toBe("Stop\n\nAlle"); });
  it("retains profiles and tagged notes through JSON export/import", () => { const show = emptyShow(); show.songs[0]?.cues.push({ ...newCue("memo"), monitorNotes: { bass: "[Eb]Bas" } }); expect(parseShow(JSON.stringify(show))).toEqual(ensureNumbers(show)); });
  it("removes tags inside groups without changing other profiles", () => { const show = emptyShow(); show.songs[0]?.cues.push({ ...newCue("group"), type: "group", children: [{ ...newCue("memo"), monitorNotes: { bass: "A", singer: "B" } }] }); const removed = removeMonitor(show, "bass"); const group = removed.songs[0]?.cues[0]; expect(group?.type === "group" && group.children[0]?.monitorNotes).toEqual({ singer: "B" }); expect(removed.monitors?.some((m) => m.id === "bass")).toBe(false); });
  it("lists who gets new content on a cue: shared text first, then personal notes", () => {
    const mons = defaultMonitors();
    expect(monitorChanges({ notes: "All in", monitorNotes: { bass: "Drop-D", keys: "  " } }, mons)).toEqual(["", "bass"]);
    expect(monitorChanges({ monitorNotes: { singer: "Verse 2" } }, mons)).toEqual(["singer"]);
    expect(monitorChanges({ notes: " " }, mons)).toEqual([]);
  });
  it("finds the next cue that changes a monitor", () => {
    const flat = [{ notes: "A" }, {}, { monitorNotes: { bass: "B" } }, { text: "C" }];
    expect(nextMonitorChange(flat, 0, "bass")).toBe(2);
    expect(nextMonitorChange(flat, 0, "singer")).toBe(3);
    expect(nextMonitorChange(flat, 0)).toBe(3);
    expect(nextMonitorChange(flat, 3, "bass")).toBe(-1);
  });
  it("follows the live cue, else the cue before standby", () => {
    expect(monitorIndex(["a", "b", "c"], "c", "a")).toBe(2);
    expect(monitorIndex(["a", "b", "c"], null, "c")).toBe(1);
    expect(monitorIndex(["a", "b", "c"], null, "a")).toBe(0);
    expect(monitorIndex(["a"], null, null)).toBe(-1);
  });
  it("defaults the overview to the selected cue and small tiles", () => {
    expect(readWallPrefs(null)).toEqual({ follow: "selected", size: "s" });
    expect(readWallPrefs('{"follow":"live","size":"l"}')).toEqual({ follow: "live", size: "l" });
    expect(readWallPrefs("not json")).toEqual({ follow: "selected", size: "s" });
  });
});