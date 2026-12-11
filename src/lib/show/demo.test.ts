import { describe, expect, it } from "vitest";
import { createDemoShow, demoShow, renderTone, DEMO_RATE, type DemoTone } from "./demo";
import { ensureNumbers, parseShow } from "./logic";
import { allCues, preflight } from "./preflight";

describe("demo show", () => {
  it("is ready to run: the show check finds nothing to fix", () => {
    const show = demoShow({ music: "a", bell: "b", finale: "c" });
    expect(preflight(show, [])).toEqual([]);
    expect(allCues(show).length).toBeGreaterThanOrEqual(6);
  });
  it("stores a sound for every audio cue it uses", async () => {
    const stored = new Map<string, Blob>();
    const show = await createDemoShow(async (id, blob) => { stored.set(id, blob); });
    const audio = allCues(show).filter((c) => c.type === "audio");
    expect(audio.length).toBe(3);
    for (const c of audio) expect(stored.get(c.type === "audio" ? c.fileId ?? "" : "")?.size ?? 0).toBeGreaterThan(44);
  });
  it("fades the intro music, not a cue that is gone", () => {
    const cues = allCues(demoShow({ music: "a", bell: "b", finale: "c" }));
    const fade = cues.find((c) => c.type === "fade");
    const target = cues.find((c) => fade?.type === "fade" && c.id === fade.target);
    expect(target?.type === "audio" && target.fileId).toBe("a");
  });
  it("survives save and reopen unchanged", () => {
    const show = demoShow({ music: "a", bell: "b", finale: "c" });
    expect(parseShow(JSON.stringify(show))).toEqual(ensureNumbers(show));
  });
  it("uses Danish names in Danish and English names elsewhere", () => {
    const f = { music: "a", bell: "b", finale: "c" };
    expect(demoShow(f, "da").songs[0]?.name).toBe("Åbning");
    expect(demoShow(f, "en").songs[0]?.name).toBe("Opening");
    expect(demoShow(f, "de").name).toBe("Demo show");
  });
  it("renders audible sound that never clips", () => {
    for (const t of ["music", "bell", "finale"] as DemoTone[]) {
      const s = renderTone(t);
      let peak = 0; for (const v of s) peak = Math.max(peak, Math.abs(v));
      expect(s.length).toBeGreaterThan(DEMO_RATE);
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThan(1);
    }
  });
});
