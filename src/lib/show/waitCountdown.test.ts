import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";
import { newCue } from "./logic";
import type { Cue } from "./types";

describe("live cue waits", () => {
  let engine: Engine;
  const chain = (): Cue[] => [{ ...newCue("wait"), type: "wait", id: "first", duration: 3, follow: "afterEnd", preWait: 2, postWait: 2 }, { ...newCue("memo"), id: "next" }];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
    engine = new Engine();
  });
  afterEach(() => { engine.panic(0); vi.useRealTimers(); });

  it("counts pre-wait, then playback, then post-wait as separate phases", async () => {
    const execute = vi.spyOn(engine, "execute");
    engine.go(chain(), 0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(engine.snapshot().find(r => r.state === "pre")?.elapsed).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(engine.snapshot().some(r => r.state === "post")).toBe(false);
    await vi.advanceTimersByTimeAsync(4000);
    expect(engine.snapshot().find(r => r.state === "post")).toMatchObject({ cueId: "first", duration: 2, elapsed: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(execute.mock.calls.map(([c]) => c.id)).toEqual(["first", "next"]);
    expect(engine.snapshot()).toEqual([]);
  });

  it("starts withStart post-wait at cue start, not after playback", async () => {
    const cues = chain(); cues[0] = { ...cues[0]!, preWait: 0, follow: "withStart" };
    engine.go(cues, 0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(engine.snapshot().find(r => r.state === "post")).toMatchObject({ duration: 2, elapsed: 1 });
  });

  it.each(["afterEnd", "withStart"] as const)("updates the live monitor position through %s without duplicating transport events", async follow => {
    const started = vi.fn(); const transport = vi.fn();
    engine.onCueStart = started; engine.onTx = transport;
    const cues = chain(); cues[0] = { ...cues[0]!, follow };
    engine.go(cues, 0);
    expect(started).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(started.mock.calls.map(([cue]) => cue.id)).toEqual(["first"]);
    await vi.advanceTimersByTimeAsync(follow === "withStart" ? 2000 : 5000);
    expect(started.mock.calls.map(([cue]) => cue.id)).toEqual(["first", "next"]);
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it.each(["stop", "stopAll", "panic", "newGo"] as const)("cancels post-wait and its queued next cue on %s", async action => {
    const execute = vi.spyOn(engine, "execute");
    engine.go(chain(), 0);
    await vi.advanceTimersByTimeAsync(5500);
    expect(engine.snapshot().some(r => r.state === "post")).toBe(true);
    if (action === "stop") engine.stopCue("first");
    if (action === "stopAll") await engine.execute({ ...newCue("stop"), type: "stop", target: "all", duration: 0 });
    if (action === "panic") engine.panic(0);
    if (action === "newGo") engine.go([{ ...newCue("memo"), id: "manual" }], 0);
    expect(engine.snapshot().some(r => r.state === "post")).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(execute.mock.calls.some(([c]) => c.id === "next")).toBe(false);
  });

  it("stopping a pre-wait prevents the cue from firing later", async () => {
    const execute = vi.spyOn(engine, "execute");
    engine.go(chain(), 0); engine.stopCue("first");
    await vi.advanceTimersByTimeAsync(10000);
    expect(execute).not.toHaveBeenCalled();
    expect(engine.snapshot()).toEqual([]);
  });

  it("reports fade progress and clears it at the end", async () => {
    await engine.execute({ ...newCue("fade"), type: "fade", duration: 2, target: "all", volume: -12, stopAfter: false });
    await vi.advanceTimersByTimeAsync(1000);
    expect(engine.snapshot().find(r => r.type === "fade")).toMatchObject({ elapsed: 1, duration: 2 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(engine.snapshot()).toEqual([]);
  });
});