import { describe, expect, it } from "vitest";
import { ASIO_DEFAULT_MS, ASIO_PRESETS, asioChunk, asioHealth, asioStatus, clampAsioMs, isAsio, listAsio, savedAsioLatency } from "./asio";

const status = { name: "Focusrite USB ASIO", channels: 18, rate: 48000, target_ms: 40, queued_ms: 44, underruns: 0, error: null };

describe("ASIO settings", () => {
  it("defaults to the normal buffer and keeps any value within 10-200 ms", () => {
    expect(savedAsioLatency()).toBe(ASIO_DEFAULT_MS);
    expect(ASIO_PRESETS.map((p) => p.ms)).toContain(ASIO_DEFAULT_MS);
    expect(clampAsioMs(1)).toBe(10);
    expect(clampAsioMs(999)).toBe(200);
    expect(clampAsioMs(NaN)).toBe(ASIO_DEFAULT_MS);
  });
  it("sends smaller packets for the low-delay choice", () => {
    expect(asioChunk(20)).toBeLessThan(asioChunk(40));
    expect(asioChunk(40)).toBeLessThan(asioChunk(160));
  });
  it("reports a healthy driver, dropouts and driver errors", () => {
    expect(asioHealth(status)).toEqual({ ok: true, text: "Focusrite USB ASIO · 48 kHz · 18 channels · buffer 44 ms · no dropouts" });
    expect(asioHealth({ ...status, rate: 44100, underruns: 3 })).toEqual({ ok: false, text: "Focusrite USB ASIO · 44.1 kHz · 18 channels · buffer 44 ms · 3 dropouts – choose a larger buffer" });
    expect(asioHealth({ ...status, error: "device lost" }).ok).toBe(false);
  });
  it("offers no ASIO drivers outside the Windows app", async () => {
    expect(await listAsio()).toEqual([]);
    expect(await asioStatus()).toBeNull();
    expect(isAsio("asio:Focusrite")).toBe(true);
    expect(isAsio("#1")).toBe(false);
  });
});
