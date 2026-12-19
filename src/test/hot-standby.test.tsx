import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RemoteState } from "@/lib/show/remote";

vi.mock("@/lib/desktop", () => ({ isDesktopBundle: () => true }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

type FakeConn = { h: Record<string, (d?: unknown) => void>; on: (e: string, f: (d?: unknown) => void) => void; close: () => void };
const net = vi.hoisted(() => ({ conn: null as FakeConn | null, target: "", role: "" }));
vi.mock("peerjs", () => ({
  Peer: class {
    destroyed = false; disconnected = false;
    on(e: string, f: () => void) { if (e === "open") queueMicrotask(f); }
    connect(id: string, o: { metadata: { role: string } }) {
      const c: FakeConn = { h: {}, on: (e, f) => { c.h[e] = f; }, close: () => {} };
      net.conn = c; net.target = id; net.role = o.metadata.role;
      return c;
    }
    destroy() {} reconnect() {}
  },
}));

import { HotStandby } from "@/components/show/HotStandby";

class FakeSocket {
  static last: FakeSocket | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) { FakeSocket.last = this; }
  close() {}
}

const state = (patch: Partial<RemoteState> = {}): RemoteState => ({ showName: "Revy", standbyId: "c2", running: [], songs: [], ...patch });

describe("backup PC banner", () => {
  const onState = vi.fn(), onAudible = vi.fn(), onTakeOver = vi.fn();
  const mount = () => render(<HotStandby showId="s" showName="Revy" cloud={false} onState={onState} onAudible={onAudible} onTakeOver={onTakeOver} />);
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", FakeSocket);
    localStorage.clear();
    localStorage.setItem("stagecue.lang", "da");
    FakeSocket.last = null;
    net.conn = null; net.target = ""; net.role = "";
    [onState, onAudible, onTakeOver].forEach((f) => f.mockClear());
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("asks for the master's address when there is no account connection", () => {
    mount();
    expect(screen.getByRole("status").textContent).toContain("local address to connect");
    expect(FakeSocket.last).toBeNull();
  });

  it("connects on the local network and passes every snapshot from the master on", () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    mount();
    expect(FakeSocket.last?.url).toBe("ws://192.168.1.20:4850/ws");
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    expect(onState).toHaveBeenCalledWith(state());
    expect(screen.getByRole("status").textContent).toContain("Following the master console");
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state({ showName: "Andet show" })) }));
    expect(screen.getByRole("status").textContent).toContain("the master is running a different show: Andet show");
  });

  it("stays silent by default and tells the console when sound is switched on", () => {
    mount();
    expect(onAudible).toHaveBeenLastCalledWith(false);
    fireEvent.change(screen.getByLabelText("Sound on this PC"), { target: { value: "on" } });
    expect(onAudible).toHaveBeenLastCalledWith(true);
  });

  it("only warns when the master goes quiet, and the operator takes over by hand", () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    mount();
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByRole("status").textContent).toContain("MASTER LOST");
    expect(onTakeOver).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    expect(onTakeOver).toHaveBeenCalledWith(false);
  });

  it("takes over by itself, once, when automatic takeover is on", () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    localStorage.setItem("stagecue.backup.auto", "1");
    mount();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(onTakeOver).not.toHaveBeenCalled(); // never heard the master: nothing to take over from
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    act(() => { vi.advanceTimersByTime(3000); });
    expect(onTakeOver).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(8000); });
    expect(onTakeOver).toHaveBeenCalledTimes(1);
    expect(onTakeOver).toHaveBeenCalledWith(true);
  });

  it("follows the master over two links at once and only loses it when both go quiet", async () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    localStorage.setItem("stagecue.backup.code", "ABCDEFGH2345");
    localStorage.setItem("stagecue.backup.auto", "1");
    mount();
    await act(async () => { await vi.waitFor(() => expect(net.target.endsWith("ABCDEFGH2345")).toBe(true)); });
    expect(net.role).toBe("backup"); // read-only on the master, and counted there as a backup PC
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    act(() => net.conn!.h["data"]!({ t: "state", s: state() }));
    expect(screen.getByRole("status").textContent).toContain("Two links");
    // The network cable drops: the internet link keeps delivering, so nothing is taken over.
    for (let i = 0; i < 5; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
      act(() => net.conn!.h["data"]!({ t: "state", s: state() }));
    }
    const text = screen.getByRole("status").textContent ?? "";
    expect(text).toContain("Following the master console");
    expect(text).toContain("Local network: ⚠ lost");
    expect(text).toContain("Internet: ● connected");
    expect(onTakeOver).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(onTakeOver).toHaveBeenCalledExactlyOnceWith(true);
  });
});
