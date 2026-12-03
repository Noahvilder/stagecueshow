import { describe, expect, it } from "vitest";
import { preflight } from "./preflight";
import type { Show } from "./types";

const show = (cues: any[]): Show => ({ id: "s", name: "x", songs: [{ id: "g", name: "A", cues }] } as any);

describe("preflight", () => {
  it("flags an empty show", () => expect(preflight(show([]), [])[0]?.code).toBe("empty"));
  it("flags audio cue without file and missing file", () => {
    const r = preflight(show([{ id: "a", name: "A", type: "audio", fileId: null }, { id: "b", name: "B", type: "audio", fileId: "f1" }]), ["f1"]);
    expect(r.map((x) => x.code)).toEqual(["noFile", "fileMissing"]);
  });
  it("flags stop cue pointing at a deleted cue, accepts 'all'", () => {
    const r = preflight(show([{ id: "s1", name: "S", type: "stop", target: "gone", duration: 0 }, { id: "s2", name: "S2", type: "stop", target: "all", duration: 0 }]), []);
    expect(r.map((x) => x.cueId)).toEqual(["s1"]);
  });
  it("checks cues inside groups", () => {
    const r = preflight(show([{ id: "g1", name: "G", type: "group", children: [{ id: "m", name: "M", type: "midi", messages: [] }] }]), []);
    expect(r[0]?.code).toBe("midiEmpty");
  });
  it("is clean for a good show", () => expect(preflight(show([{ id: "a", name: "A", type: "audio", fileId: "f" }]), [])).toEqual([]));
  it("warns for disabled universes and accepts channel 5120 when ten are enabled", () => {
    const base = show([{ id: "light", name: "Lights", type: "dmx", values: [{ ch: 5120, v: 255 }], fade: 0 }]);
    expect(preflight({ ...base, dmx: { protocol: "artnet", host: "", universe: 1, hz: 40, universes: 9 } }, []).map((issue) => issue.code)).toEqual(["dmxUniverse"]);
    expect(preflight({ ...base, dmx: { protocol: "artnet", host: "", universe: 1, hz: 40, universes: 10 } }, [])).toEqual([]);
  });

  it("flags an ASIO output this computer does not have, also through a numbered output", () => {
    const s = show([{ id: "a", name: "A", type: "audio", fileId: "f", outputId: "asio:Focusrite" }, { id: "b", name: "B", type: "audio", fileId: "f", outputId: "#1" }, { id: "c", name: "C", type: "audio", fileId: "f", outputId: "speakers" }]);
    const resolveAudio = (id: string) => (id === "#1" ? "asio:Focusrite" : id);
    expect(preflight(s, [], { audioOutputs: ["speakers"], resolveAudio }).map((x) => [x.code, x.cueId])).toEqual([["asioMissing", "a"], ["asioMissing", "b"]]);
    expect(preflight(s, [], { audioOutputs: ["speakers", "asio:Focusrite"], resolveAudio })).toEqual([]);
  });
  it("warns when a looping track would stall a playlist, but lets a playlist end on one", () => {
    const track = (id: string, loop: boolean) => ({ id, name: id, type: "audio", fileId: "f", loop });
    const list = (children: unknown[], loop = false) => show([{ id: "g", name: "G", type: "group", mode: "sequence", loop, children }]);
    expect(preflight(list([track("a", true), track("b", false)]), []).map((x) => x.code)).toEqual(["playlistStuck"]);
    expect(preflight(list([track("a", false), track("b", true)]), [])).toEqual([]);
    expect(preflight(list([track("a", false), track("b", true)], true), []).map((x) => x.code)).toEqual(["playlistStuck"]);
    expect(preflight(show([{ id: "g", name: "G", type: "group", children: [track("a", true), track("b", false)] }]), [])).toEqual([]);
  });
});
