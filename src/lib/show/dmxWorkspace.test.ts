import { describe, expect, it } from "vitest";
import { captureDmx, editDmxCue } from "./dmxWorkspace";
import { emptyShow, newCue } from "./logic";
import type { DmxCue, GroupCue } from "./types";

describe("DMX workspace", () => {
  it("records all 512 channels including zero in a full scene", () => {
    const levels = new Float32Array(513); levels[1] = 255; levels[512] = 127.6;
    const values = captureDmx(levels, true);
    expect(values).toHaveLength(512);
    expect(values[0]).toEqual({ ch: 1, v: 255 });
    expect(values[1]).toEqual({ ch: 2, v: 0 });
    expect(values[511]).toEqual({ ch: 512, v: 128 });
  });
  it("records only lit channels for a partial scene", () => {
    const levels = new Float32Array(513); levels[42] = 204;
    expect(captureDmx(levels, false)).toEqual([{ ch: 42, v: 204 }]);
  });
  it("updates light cues inside groups without changing other cues", () => {
    const light = newCue("dmx") as DmxCue;
    const audio = newCue("audio");
    const group = { ...newCue("group"), children: [light, audio] } as GroupCue;
    const show = { ...emptyShow(), songs: [{ id: "scene", name: "Scene", cues: [group] }] };
    const result = editDmxCue(show, light.id, { fade: 2, values: [{ ch: 512, v: 255 }] }, false);
    const updated = result.songs[0]?.cues[0];
    expect(updated?.type).toBe("group");
    if (updated?.type !== "group") throw new Error("Missing group");
    expect(updated.children[0]).toEqual({ ...light, fade: 2, values: [{ ch: 512, v: 255 }] });
    expect(updated.children[1]).toBe(audio);
    expect(show.songs[0]?.cues[0]).toBe(group);
  });
  it("keeps light cue data unchanged when the show is locked", () => {
    const light = newCue("dmx");
    const show = { ...emptyShow(), songs: [{ id: "scene", name: "Scene", cues: [light] }] };
    expect(editDmxCue(show, light.id, { fade: 99 }, true)).toBe(show);
  });
  it("captures channels from every universe in use", () => {
    const levels = new Float32Array(5121); levels[3] = 10; levels[513] = 200; levels[1025] = 50;
    expect(captureDmx(levels, false, 2)).toEqual([{ ch: 3, v: 10 }, { ch: 513, v: 200 }]);
    expect(captureDmx(levels, true, 2)).toHaveLength(1024);
  });
  it("preserves an unlit channel name in full scenes and a lit universe-two channel name", () => {
    const levels = new Float32Array(5121); levels[513] = 200;
    const previous = [{ ch: 4, v: 0, label: "Front" }, { ch: 513, v: 10, label: "Back" }];
    const full = captureDmx(levels, true, 2, previous);
    expect(full[3]).toEqual({ ch: 4, v: 0, label: "Front" });
    expect(full[512]).toEqual({ ch: 513, v: 200, label: "Back" });
    expect(captureDmx(levels, false, 2, previous)).toEqual([{ ch: 513, v: 200, label: "Back" }]);
    expect(captureDmx(levels, true, 10)).toHaveLength(5120);
  });

});
