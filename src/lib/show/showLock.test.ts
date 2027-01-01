import { describe, expect, it, vi } from "vitest";
import { lockCodeError } from "./showLock";
import { Engine } from "./engine";
import { newCue, newMidiMsg } from "./logic";

describe("operator pause lock", () => {
  it("requires four digits and the same code entered twice", () => {
    expect(lockCodeError("1234", "1234")).toBeNull();
    expect(lockCodeError("1234", "1235")).not.toBeNull();
    expect(lockCodeError("", "")).not.toBeNull();
    expect(lockCodeError("123", "123")).not.toBeNull();
    expect(lockCodeError("abcd", "abcd")).not.toBeNull();
  });
  it("blocks local, remote and timecode firing at the shared engine gate", async () => {
    const engine = new Engine(); engine.operatorLocked = true;
    const tx = vi.fn(); engine.onTx = tx;
    const cue = newCue("wait");
    engine.go([cue], 0);
    expect(tx).not.toHaveBeenCalled();
    expect(await engine.execute(cue)).toBe(false);
    expect(engine.snapshot()).toEqual([]);
  });
  it("blocks MIDI test and LFO messages while locked", () => {
    const engine = new Engine(); engine.operatorLocked = true;
    const error = vi.fn(); engine.onError = error;
    engine.sendMidi(newMidiMsg());
    engine.sendMidi({ ...newMidiMsg(), kind: "lfo" });
    expect(error).not.toHaveBeenCalled();
    expect(engine.snapshot()).toEqual([]);
  });
  it("permits cue execution again after unlock", async () => {
    const engine = new Engine(); engine.operatorLocked = true;
    expect(await engine.execute(newCue("memo"))).toBe(false);
    engine.operatorLocked = false;
    expect(await engine.execute(newCue("memo"))).toBe(true);
  });
});