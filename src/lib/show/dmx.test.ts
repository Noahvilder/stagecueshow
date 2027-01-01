import { describe, it, expect, vi } from "vitest";
import { encodeArtNet, encodeSacn, parseQuick, DmxOut, sacnHost, dmxAddr, dmxLabel, dmxSplit, universeCount, DMX_DEFAULTS } from "./dmx";

describe("dmx", () => {
  it("reports only successful recent frame batches, and flags send failures", async () => {
    const invoke = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("__TAURI_INTERNALS__", { invoke });
    const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
    const d = new DmxOut();
    try {
      expect(d.outputHealth(1000).fps).toBe(0);
      d.set(1, 100);
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      expect(d.outputHealth(1000)).toEqual({ fps: 1, failed: false, hold: false });
      expect(d.outputHealth(2001).fps).toBe(0);
      clock.mockReturnValue(2001); invoke.mockRejectedValueOnce(new Error("disconnected"));
      d.set(1, 0);
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      expect(d.outputHealth(2001)).toEqual({ fps: 0, failed: true, hold: false });
    } finally { d.dispose(); clock.mockRestore(); vi.unstubAllGlobals(); }
  });
  it("Art-Net header, universe and data", () => {
    const lv = new Uint8Array(512); lv[0] = 255; lv[511] = 7;
    const p = encodeArtNet(lv, 2);
    expect(new TextDecoder().decode(p.subarray(0, 7))).toBe("Art-Net");
    expect(p[9]).toBe(0x50); expect(p[14]).toBe(1); expect(p[16]).toBe(2); expect(p[18]).toBe(255); expect(p[529]).toBe(7);
  });
  it("sACN universe and data", () => {
    const lv = new Uint8Array(512); lv[0] = 128;
    const p = encodeSacn(lv, 3);
    expect(p.length).toBe(638); expect(((p[113] ?? 0) << 8) | (p[114] ?? 0)).toBe(3); expect(p[126]).toBe(128);
    expect(sacnHost(3)).toBe("239.255.0.3");
  });
  it("quick input", () => {
    const m = parseQuick("1-4 @ 80"); expect(m).not.toBe("clear");
    expect([...(m as Map<number, number>).entries()]).toEqual([[1, 204], [2, 204], [3, 204], [4, 204]]);
    expect((parseQuick("10 @ 255 dmx") as Map<number, number>).get(10)).toBe(255);
    expect((parseQuick("1+3 @ full") as Map<number, number>).size).toBe(2);
    expect(parseQuick("clear")).toBe("clear");
    expect(parseQuick("600 @ 50")).toBeNull();
  });
  it("fades halfway and finishes, untouched channels stay", () => {
    const d = new DmxOut(); d.levels[5] = 100;
    d.run({ values: [{ ch: 1, v: 200 }], fade: 2 }, 0);
    d.step(1000); expect(Math.round(d.levels[1] ?? 0)).toBe(100);
    d.step(2000); expect(d.levels[1]).toBe(200); expect(d.levels[5]).toBe(100);
  });
  it("full scene zeroes other channels", () => {
    const d = new DmxOut(); d.levels[5] = 100;
    d.run({ values: [{ ch: 1, v: 50 }], fade: 0, full: true }, 0);
    d.step(0); expect(d.levels[5]).toBe(0); expect(d.levels[1]).toBe(50);
  });
  it("allows 1 to 10 universes, and one for shows saved before", () => {
    expect(universeCount(undefined)).toBe(1);
    expect(universeCount(DMX_DEFAULTS)).toBe(1);
    expect(universeCount({ universes: 10 })).toBe(10);
    expect(universeCount({ universes: 11 })).toBe(10);
    expect(universeCount({ universes: 0 })).toBe(1);
  });
  it("addresses channels per universe and keeps universe 1 unchanged", () => {
    expect(dmxAddr(1, 5)).toBe(5);
    expect(dmxAddr(2, 1)).toBe(513);
    expect(dmxAddr(10, 512)).toBe(5120);
    expect(dmxSplit(513)).toEqual({ u: 2, ch: 1 });
    expect(dmxSplit(512)).toEqual({ u: 1, ch: 512 });
    expect(dmxLabel(5)).toBe("5");
    expect(dmxLabel(513)).toBe("2/1");
  });
  it("sends one frame per universe on consecutive universe numbers", () => {
    const d = new DmxOut(); d.settings = { ...DMX_DEFAULTS, universe: 3, universes: 10 };
    d.run({ values: [{ ch: 1, v: 10 }, { ch: dmxAddr(2, 1), v: 20 }, { ch: dmxAddr(10, 512), v: 30 }], fade: 0 }, 0);
    const f = d.frames();
    expect(f.map((x) => x.universe)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(f[0]?.data[18]).toBe(10); expect(f[1]?.data[18]).toBe(20); expect(f[9]?.data[18 + 511]).toBe(30);
    expect(f[1]?.data[14]).toBe(3); // Art-Net universe 4 is 3 on the wire
    expect(f[2]?.data[18]).toBe(0);
  });
  it("sACN multicast address follows each universe", () => {
    const d = new DmxOut(); d.settings = { protocol: "sacn", host: "", universe: 1, hz: 40, universes: 2 };
    expect(d.frames().map((x) => x.host)).toEqual(["239.255.0.1", "239.255.0.2"]);
  });
  it("a single-universe show sends exactly one frame", () => {
    const d = new DmxOut();
    expect(d.frames()).toHaveLength(1);
  });
  it("full scene and blackout reach every universe in use", () => {
    const d = new DmxOut(); d.settings = { ...DMX_DEFAULTS, universes: 3 };
    d.levels[dmxAddr(3, 7)] = 99;
    d.run({ values: [{ ch: dmxAddr(2, 1), v: 50 }], fade: 0, full: true }, 0);
    expect(d.levels[dmxAddr(3, 7)]).toBe(0); expect(d.levels[dmxAddr(2, 1)]).toBe(50);
    d.blackout(0); expect(d.levels[dmxAddr(2, 1)]).toBe(0);
  });
  it("clears inactive levels and pending fades before a universe is re-enabled", () => {
    const d = new DmxOut(); d.configure({ ...DMX_DEFAULTS, universes: 10 });
    d.run({ values: [{ ch: 5120, v: 255 }], fade: 10 }, 0);
    d.step(5000); expect(d.levels[5120]).toBe(127.5);
    d.configure({ ...DMX_DEFAULTS, universes: 1 });
    expect(d.levels[5120]).toBe(0); expect(d.frames()).toHaveLength(1);
    d.step(10000); expect(d.levels[5120]).toBe(0);
    d.run({ values: [{ ch: 5120, v: 255 }], fade: 0 }, 0);
    d.set(5120, 255); expect(d.levels[5120]).toBe(0);
    d.configure({ ...DMX_DEFAULTS, universes: 10 });
    expect(d.frames()[9]?.data[529]).toBe(0);
    d.run({ values: [{ ch: 5120, v: 255 }], fade: 0 }, 0);
    expect(d.frames()[9]?.data[529]).toBe(255);
    d.dispose();
  });
  it("encodes all ten sACN universes without crossing channel boundaries", () => {
    const d = new DmxOut(); d.configure({ ...DMX_DEFAULTS, protocol: "sacn", host: "", universes: 10 });
    d.run({ values: [{ ch: 512, v: 21 }, { ch: 513, v: 42 }, { ch: 5120, v: 255 }], fade: 0 }, 0);
    const frames = d.frames(17);
    expect(frames).toHaveLength(10);
    expect(frames[0]?.data[637]).toBe(21);
    expect(frames[1]?.data[126]).toBe(42);
    expect(frames[9]?.data[637]).toBe(255);
    expect(frames[9]?.data[114]).toBe(10);
    expect(frames[9]?.host).toBe("239.255.0.10");
    d.dispose();
  });

});
