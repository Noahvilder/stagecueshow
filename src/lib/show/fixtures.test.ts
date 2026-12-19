import { describe, expect, it } from "vitest";
import { DmxOut, dmxAddr } from "./dmx";
import { colorLevels, dmxNames, fixtureColor, fixtureIssues, fixtureLevels, guessKind, importFixtureFile, nextFreeAddress, parseProfileText, resolveFixtures } from "./fixtures";
import { preflight } from "./preflight";
import type { Show } from "./types";

const base = { protocol: "artnet" as const, host: "2.255.255.255", universe: 1, hz: 40 };
const rig = (fixtures: NonNullable<Show["dmx"]>["fixtures"], extra: Partial<NonNullable<Show["dmx"]>> = {}): NonNullable<Show["dmx"]> => ({ ...base, fixtures: fixtures ?? [], ...extra });

describe("lamps", () => {
  it("puts each channel of a lamp on consecutive addresses from its start channel", () => {
    const [f] = resolveFixtures(rig([{ id: "a", name: "Front", profileId: "gen:drgb", address: 10 }]));
    expect(f!.channels.map((c) => [c.addr, c.kind])).toEqual([[10, "dimmer"], [11, "red"], [12, "green"], [13, "blue"]]);
  });

  it("names channels after the lamp, and a name typed for one channel wins", () => {
    const names = dmxNames(rig([{ id: "a", name: "Front", profileId: "gen:rgb", address: 1 }, { id: "b", name: "Spot", profileId: "gen:dimmer", address: 20 }], { names: { 2: "Min grønne" } }));
    expect(names).toEqual({ 1: "Front · Red", 2: "Min grønne", 3: "Front · Blue", 20: "Spot" });
  });

  it("leaves out a lamp whose type no longer exists instead of failing", () => {
    expect(resolveFixtures(rig([{ id: "a", name: "X", profileId: "gone", address: 1 }]))).toEqual([]);
    expect(resolveFixtures(undefined)).toEqual([]);
  });

  it("warns when two lamps share a channel", () => {
    const dmx = rig([{ id: "a", name: "A", profileId: "gen:rgb", address: 1 }, { id: "b", name: "B", profileId: "gen:rgb", address: 3 }, { id: "c", name: "C", profileId: "gen:rgb", address: 6 }]);
    expect(fixtureIssues(dmx)).toEqual([{ id: "b", name: "B", code: "overlap" }]);
  });

  it("warns when a lamp runs past channel 512 or sits in a universe that is not switched on", () => {
    expect(fixtureIssues(rig([{ id: "a", name: "A", profileId: "gen:rgb", address: 511 }], { universes: 2 }))).toEqual([{ id: "a", name: "A", code: "range" }]);
    expect(fixtureIssues(rig([{ id: "a", name: "A", profileId: "gen:rgb", address: dmxAddr(2, 1) }]))).toEqual([{ id: "a", name: "A", code: "range" }]);
    expect(fixtureIssues(rig([{ id: "a", name: "A", profileId: "gen:rgb", address: dmxAddr(2, 1) }], { universes: 2 }))).toEqual([]);
  });

  it("reports lamp problems in the show check", () => {
    const show = { version: 1, name: "S", panicFade: 1, typeColors: {}, songs: [{ id: "s", name: "S", cues: [{ id: "c", type: "memo", name: "M", text: "", number: "1" }] }], dmx: rig([{ id: "a", name: "A", profileId: "gen:rgb", address: 1 }, { id: "b", name: "B", profileId: "gen:rgb", address: 2 }, { id: "c", name: "C", profileId: "gen:rgb", address: 600 }]) } as unknown as Show;
    expect(preflight(show, []).map((i) => [i.code, i.cueName])).toEqual([["fixtureOverlap", "B"], ["fixtureRange", "C"]]);
  });

  it("suggests the first free start channel in the chosen universe", () => {
    const dmx = rig([{ id: "a", name: "A", profileId: "gen:rgb", address: 1 }, { id: "b", name: "B", profileId: "gen:rgb", address: 5 }]);
    expect(nextFreeAddress(dmx, 1, 1)).toBe(4);
    expect(nextFreeAddress(dmx, 1, 3)).toBe(8);
    expect(nextFreeAddress(dmx, 2, 3)).toBe(dmxAddr(2, 1));
    expect(nextFreeAddress(rig([]), 1, 513)).toBeNull();
  });

  it("turns a picked colour into red, green and blue levels and back, without touching the dimmer", () => {
    const [f] = resolveFixtures(rig([{ id: "a", name: "A", profileId: "gen:drgb", address: 1 }]));
    const levels = colorLevels(f!, "#ff8000");
    expect([...levels]).toEqual([[2, 255], [3, 128], [4, 0]]);
    expect(fixtureColor(f!, (a) => levels.get(a) ?? 0)).toBe("#ff8000");
    const [dim] = resolveFixtures(rig([{ id: "d", name: "D", profileId: "gen:dimmer", address: 1 }]));
    expect(fixtureColor(dim!, () => 255)).toBeNull();
  });

  it("Fuld lights dimmer and colours but leaves strobe alone; Sluk zeroes every channel", () => {
    const [f] = resolveFixtures(rig([{ id: "a", name: "A", profileId: "gen:drgbs", address: 1 }]));
    expect([...fixtureLevels(f!, true)]).toEqual([[1, 255], [2, 255], [3, 255], [4, 255]]);
    expect([...fixtureLevels(f!, false)]).toEqual([[1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]);
  });

  it("lamp levels are plain channel levels on the shared output", () => {
    const out = new DmxOut();
    out.configure({ ...base });
    const [f] = resolveFixtures(rig([{ id: "a", name: "A", profileId: "gen:rgb", address: 10 }]));
    out.run({ values: [...colorLevels(f!, "#102030")].map(([ch, v]) => ({ ch, v })), fade: 0 });
    expect([...out.snapshot(1).subarray(9, 12)]).toEqual([0x10, 0x20, 0x30]);
    out.dispose();
  });

  it("reads what a typed channel does from its name", () => {
    expect(parseProfileText("Dæmper\nRød, Grøn\nBlå\n\nPan fine\nGobo")).toEqual([
      { name: "Dæmper", kind: "dimmer" }, { name: "Rød", kind: "red" }, { name: "Grøn", kind: "green" }, { name: "Blå", kind: "blue" }, { name: "Pan fine", kind: "other" }, { name: "Gobo", kind: "other" },
    ]);
    expect(["Red", "Green", "Blue", "White", "Master dimmer", "Strobe", "Pan", "Tilt"].map(guessKind)).toEqual(["red", "green", "blue", "white", "dimmer", "strobe", "pan", "tilt"]);
  });

  it("imports an Open Fixture Library file with one lamp type per mode", () => {
    const ofl = JSON.stringify({
      name: "Par 64 LED",
      availableChannels: {
        Dimmer: { capability: { type: "Intensity" } },
        Red: { capability: { type: "ColorIntensity", color: "Red" } },
        Green: { capability: { type: "ColorIntensity", color: "Green" } },
        Blue: { capability: { type: "ColorIntensity", color: "Blue" } },
        Strobe: { capabilities: [{ type: "NoFunction" }, { type: "ShutterStrobe" }] },
      },
      modes: [{ name: "3-channel", channels: ["Red", "Green", "Blue"] }, { name: "5-channel", channels: ["Dimmer", "Red", "Green", "Blue", "Strobe"] }, { name: "Matrix", channels: [{ insert: "matrixChannels" }] }],
    });
    const got = importFixtureFile(ofl, "par.json");
    expect(got.map((p) => p.name)).toEqual(["Par 64 LED – 3-channel", "Par 64 LED – 5-channel"]);
    expect(got[1]!.channels.map((c) => c.kind)).toEqual(["dimmer", "red", "green", "blue", "strobe"]);
  });

  it("imports a QLC+ file with one lamp type per mode", () => {
    const qxf = `<?xml version="1.0" encoding="UTF-8"?>
<FixtureDefinition xmlns="http://www.qlcplus.org/FixtureDefinition">
 <Manufacturer>Acme</Manufacturer><Model>Wash 7</Model><Type>Color Changer</Type>
 <Channel Name="Master" Preset="IntensityMasterDimmer"/>
 <Channel Name="Red" Preset="IntensityRed"/>
 <Channel Name="Green"><Group Byte="0">Intensity</Group><Colour>Green</Colour></Channel>
 <Channel Name="Blue" Preset="IntensityBlue"/>
 <Channel Name="Pan" Preset="PositionPan"/>
 <Channel Name="Pan fine" Preset="PositionPanFine"/>
 <Mode Name="6 Channel"><Channel Number="1">Red</Channel><Channel Number="0">Master</Channel><Channel Number="2">Green</Channel><Channel Number="3">Blue</Channel><Channel Number="4">Pan</Channel><Channel Number="5">Pan fine</Channel></Mode>
</FixtureDefinition>`;
    const got = importFixtureFile(qxf, "wash.qxf");
    expect(got).toEqual([{ id: "", name: "Acme Wash 7 – 6 Channel", channels: [
      { name: "Master", kind: "dimmer" }, { name: "Red", kind: "red" }, { name: "Green", kind: "green" }, { name: "Blue", kind: "blue" }, { name: "Pan", kind: "pan" }, { name: "Pan fine", kind: "other" },
    ] }]);
  });

  it("refuses files that are not lamp files", () => {
    expect(importFixtureFile("hello", "x.txt")).toEqual([]);
    expect(importFixtureFile('{"name":"show","songs":[]}', "show.json")).toEqual([]);
    expect(importFixtureFile("<html><body/></html>", "x.xml")).toEqual([]);
    expect(importFixtureFile("{ broken", "x.json")).toEqual([]);
  });
});
