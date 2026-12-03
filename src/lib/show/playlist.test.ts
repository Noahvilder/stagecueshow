import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";
import { groupDuration, newCue, playlistOrder } from "./logic";
import type { Cue, GroupCue } from "./types";

const wait = (id: string, duration: number, patch: Partial<Cue> = {}): Cue => ({ ...newCue("wait"), id, name: id, duration, ...patch } as Cue);
const memo = (id: string): Cue => ({ ...newCue("memo"), id, name: id } as Cue);
const group = (children: Cue[], patch: Partial<GroupCue> = {}): GroupCue => ({ ...newCue("group"), id: "g", name: "g", children, ...patch } as GroupCue);

describe("playlist order and length", () => {
  it("plays in list order, and shuffle uses every item exactly once", () => {
    expect(playlistOrder(4, "sequence")).toEqual([0, 1, 2, 3]);
    const shuffled = playlistOrder(6, "shuffle", () => 0);
    expect(shuffled).not.toEqual([0, 1, 2, 3, 4, 5]);
    expect([...shuffled].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect([...playlistOrder(6, "shuffle", () => 0.999999)].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("a group without a mode still lasts as long as its longest cue", () => {
    const kids = [wait("a", 5), wait("b", 2, { preWait: 4 })];
    expect(groupDuration(kids, (c) => (c.type === "wait" ? c.duration : 0))).toBe(6);
  });
  it("a playlist lasts the sum of its items plus the gaps, and forever when it repeats", () => {
    const kids = [wait("a", 5), wait("b", 2, { preWait: 1 }), wait("c", 3)];
    const dur = (c: Cue) => (c.type === "wait" ? c.duration : 0);
    expect(groupDuration(kids, dur, { mode: "sequence", gap: 2 })).toBe(15);
    expect(groupDuration(kids, dur, { mode: "shuffle" })).toBe(11);
    expect(groupDuration(kids, dur, { mode: "sequence", loop: true })).toBe(Infinity);
  });
});

describe("playlist playback", () => {
  let engine: Engine;
  let played: string[];
  beforeEach(() => {
    vi.useFakeTimers();
    engine = new Engine();
    played = [];
    const run = engine.execute.bind(engine);
    vi.spyOn(engine, "execute").mockImplementation((c: Cue) => { played.push(c.id); return run(c); });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("starts each item when the previous one ends, with the chosen gap", async () => {
    engine.go([group([wait("a", 2), memo("b"), wait("c", 1)], { mode: "sequence", gap: 1 }), memo("after")], 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(played).toEqual(["g", "a"]);
    await vi.advanceTimersByTimeAsync(2900);
    expect(played).toEqual(["g", "a"]);
    await vi.advanceTimersByTimeAsync(100); // 2 s track + 1 s gap
    expect(played).toEqual(["g", "a", "b"]);
    await vi.advanceTimersByTimeAsync(1000); // instant item, then the gap
    expect(played).toEqual(["g", "a", "b", "c"]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(played).toEqual(["g", "a", "b", "c"]);
  });

  it("a group without a mode still fires everything on GO", async () => {
    engine.go([group([wait("a", 2), memo("b")])], 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(played).toEqual(["g", "a", "b"]);
  });

  it("repeats when asked to, and a round of instant cues never spins", async () => {
    engine.go([group([wait("a", 1), wait("b", 1)], { mode: "sequence", loop: true })], 0);
    await vi.advanceTimersByTimeAsync(4100);
    expect(played).toEqual(["g", "a", "b", "a", "b", "a"]);
    engine.panic(0);
    played.length = 0;
    engine.go([group([memo("x"), memo("y")], { mode: "sequence", loop: true })], 0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(played.length).toBeLessThanOrEqual(12);
  });

  it("auto-follow after a playlist waits for the whole list", async () => {
    engine.go([group([wait("a", 2), wait("b", 3)], { mode: "sequence", follow: "afterEnd" }), memo("next")], 0);
    await vi.advanceTimersByTimeAsync(4900);
    expect(played).not.toContain("next");
    await vi.advanceTimersByTimeAsync(200);
    expect(played).toContain("next");
  });

  it("stopping the playlist, a stop cue aimed at it, and panic all end it", async () => {
    const list = () => group([wait("a", 1), wait("b", 1), wait("c", 1)], { mode: "sequence" });
    for (const stop of [() => engine.stopCue("g"), () => { void engine.execute({ ...newCue("stop"), target: "g" } as Cue); }, () => engine.panic(0)]) {
      played.length = 0;
      engine.go([list()], 0);
      await vi.advanceTimersByTimeAsync(500);
      stop();
      await vi.advanceTimersByTimeAsync(5000);
      expect(played.filter((id) => ["a", "b", "c"].includes(id))).toEqual(["a"]);
    }
  });
});

describe("what a backup PC is told", () => {
  it("reports the operator's GO once, not the cues that follow by themselves", () => {
    vi.useFakeTimers();
    const engine = new Engine();
    const seen: unknown[] = [];
    engine.onTx = (e) => seen.push(e);
    engine.go([{ ...memo("one"), follow: "withStart" } as Cue, memo("two"), memo("three")], 0);
    vi.advanceTimersByTime(1000);
    engine.go([memo("solo")], 0);
    engine.stopCue("one");
    engine.panic(2);
    expect(seen).toEqual([{ k: "go", id: "one" }, { k: "fire", id: "solo" }, { k: "stopCue", id: "one" }, { k: "panic", fade: 2 }]);
    vi.useRealTimers();
  });
  it("sends no MIDI or OSC while following a master", async () => {
    const engine = new Engine();
    const midi = vi.spyOn(engine, "sendMidi").mockImplementation(() => {});
    engine.shadow = true;
    await engine.execute(newCue("midi"));
    expect(midi).not.toHaveBeenCalled();
    engine.shadow = false;
    await engine.execute(newCue("midi"));
    expect(midi).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
