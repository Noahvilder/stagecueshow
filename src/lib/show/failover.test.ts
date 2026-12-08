import { describe, expect, it } from "vitest";
import { MASTER_TIMEOUT_MS, TX_KEEP, masterLost, masterWsUrl, newTx, pushTx, shouldTakeOver, type TxLog } from "./failover";
import { DmxOut } from "./dmx";

const log = (epoch: number, ids: string[]): TxLog => ids.reduce<TxLog>((l, id) => pushTx(l, { k: "go", id }), { epoch, ev: [] });

describe("backup follows the master", () => {
  it("replays nothing on first contact, then every new action once and in order", () => {
    const first = newTx(log(1, ["a", "b"]), null);
    expect(first.run).toEqual([]);
    const next = newTx(log(1, ["a", "b", "c", "d"]), first.seen);
    expect(next.run.map((e) => e.id)).toEqual(["c", "d"]);
    expect(newTx(log(1, ["a", "b", "c", "d"]), next.seen).run).toEqual([]);
  });
  it("does not fire old cues when the master restarts", () => {
    const seen = newTx(log(1, ["a", "b", "c"]), null).seen;
    const after = newTx(log(2, ["x"]), seen);
    expect(after.run).toEqual([]);
    expect(newTx(pushTx(log(2, ["x"]), { k: "panic", fade: 0 }), after.seen).run.map((e) => e.k)).toEqual(["panic"]);
  });
  it("keeps a short history and ignores a master that sends none", () => {
    expect(log(1, Array.from({ length: 40 }, (_, i) => String(i))).ev).toHaveLength(TX_KEEP);
    expect(newTx(undefined, null)).toEqual({ run: [], seen: null });
  });
});

describe("taking over", () => {
  it("counts the master as lost after four silent seconds, never before it was heard", () => {
    expect(masterLost(0, 999999)).toBe(false);
    expect(masterLost(1000, 1000 + MASTER_TIMEOUT_MS)).toBe(false);
    expect(masterLost(1000, 1001 + MASTER_TIMEOUT_MS)).toBe(true);
  });
  it("takes over by itself only when automatic takeover is switched on", () => {
    expect(shouldTakeOver(false, 1000, 99999)).toBe(false);
    expect(shouldTakeOver(true, 1000, 99999)).toBe(true);
    expect(shouldTakeOver(true, 0, 99999)).toBe(false);
  });
  it("accepts the address as shown on the master, and rejects nonsense", () => {
    expect(masterWsUrl("192.168.1.20")).toBe("ws://192.168.1.20:4850/ws");
    expect(masterWsUrl(" http://192.168.1.20:4850/?monitor=a ")).toBe("ws://192.168.1.20:4850/ws");
    expect(masterWsUrl("studio-pc:5000")).toBe("ws://studio-pc:5000/ws");
    expect(masterWsUrl("")).toBeNull();
    expect(masterWsUrl("192.168.1.20:99999")).toBeNull();
    expect(masterWsUrl("not an address")).toBeNull();
  });
  it("a following backup keeps light levels current without sending them", () => {
    const sent: unknown[] = [];
    const g = globalThis as unknown as { __TAURI_INTERNALS__?: unknown };
    g.__TAURI_INTERNALS__ = { invoke: (_c: string, a: unknown) => { sent.push(a); return Promise.resolve(); } };
    try {
      const out = new DmxOut();
      out.hold = true;
      out.run({ values: [{ ch: 1, v: 200 }], fade: 0 });
      expect(out.levels[1]).toBe(200);
      expect(sent).toHaveLength(0);
      out.hold = false;
      out.set(2, 10);
      expect(sent.length).toBeGreaterThan(0);
      out.dispose();
    } finally { delete g.__TAURI_INTERNALS__; }
  });
});

describe("one connection to the master", () => {
  it("is off, connecting, live or lost", async () => {
    const { linkStatus, MASTER_TIMEOUT_MS } = await import("./failover");
    expect(linkStatus(false, 5000, 5100)).toBe("off");
    expect(linkStatus(true, 0, 99999)).toBe("connecting");
    expect(linkStatus(true, 5000, 5000 + MASTER_TIMEOUT_MS)).toBe("live");
    expect(linkStatus(true, 5000, 5001 + MASTER_TIMEOUT_MS)).toBe("lost");
  });
});
