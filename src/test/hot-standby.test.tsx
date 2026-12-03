import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RemoteState } from "@/lib/show/remote";

vi.mock("@/lib/desktop", () => ({ isDesktopBundle: () => true }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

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
    [onState, onAudible, onTakeOver].forEach((f) => f.mockClear());
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("asks for the master's address when there is no account connection", () => {
    mount();
    expect(screen.getByRole("status").textContent).toContain("lokale adresse for at forbinde");
    expect(FakeSocket.last).toBeNull();
  });

  it("connects on the local network and passes every snapshot from the master on", () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    mount();
    expect(FakeSocket.last?.url).toBe("ws://192.168.1.20:4850/ws");
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    expect(onState).toHaveBeenCalledWith(state());
    expect(screen.getByRole("status").textContent).toContain("Følger master-pulten");
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state({ showName: "Andet show" })) }));
    expect(screen.getByRole("status").textContent).toContain("master kører et andet show: Andet show");
  });

  it("stays silent by default and tells the console when sound is switched on", () => {
    mount();
    expect(onAudible).toHaveBeenLastCalledWith(false);
    fireEvent.change(screen.getByLabelText("Lyd på denne PC"), { target: { value: "on" } });
    expect(onAudible).toHaveBeenLastCalledWith(true);
  });

  it("only warns when the master goes quiet, and the operator takes over by hand", () => {
    localStorage.setItem("stagecue.backup.lan", "192.168.1.20");
    mount();
    act(() => FakeSocket.last!.onmessage!({ data: JSON.stringify(state()) }));
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByRole("status").textContent).toContain("MASTER TABT");
    expect(onTakeOver).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Overtag" }));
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
});
