import { useEffect, useState } from "react";
import type { Engine } from "@/lib/show/engine";
import { dmx } from "@/lib/show/dmx";
import { asioStatus, type AsioStatus } from "@/lib/show/asio";
import { isDesktop } from "@/lib/desktop";

type Battery = EventTarget & { level: number; charging: boolean };
type State = "ok" | "warning" | "unknown";
export function HealthBar({ engine, audioIssue, midiIssue, midiCount, midiKnown, onDetails }: {
  engine: Engine | null; audioIssue: boolean; midiIssue: boolean; midiCount: number; midiKnown: boolean; onDetails: () => void;
}) {
  const [audio, setAudio] = useState<AudioContextState[]>([]);
  const [dmxStatus, setDmxStatus] = useState({ fps: 0, failed: false, hold: false });
  const [desktop, setDesktop] = useState(false);
  const [asio, setAsio] = useState<AsioStatus | null>(null);
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    let dead = false, busy = false;
    const desktop = isDesktop(); setDesktop(desktop);
    const update = async () => {
      if (dead || busy) return;
      busy = true;
      setAudio(engine?.audioHealth() ?? []); setDmxStatus(dmx.outputHealth());
      if (desktop) { const status = await asioStatus(); if (!dead) setAsio(status); }
      busy = false;
    };
    void update(); const timer = setInterval(() => void update(), 1000);
    return () => { dead = true; clearInterval(timer); };
  }, [engine]);
  useEffect(() => {
    let dead = false, source: Battery | null = null;
    const update = () => { if (!dead && source) setBattery({ level: source.level, charging: source.charging }); };
    const nav = navigator as Navigator & { getBattery?: () => Promise<Battery> };
    if (nav.getBattery) void nav.getBattery().then((b) => {
      if (dead) return; source = b; update(); b.addEventListener("levelchange", update); b.addEventListener("chargingchange", update);
    }).catch(() => {});
    return () => { dead = true; source?.removeEventListener("levelchange", update); source?.removeEventListener("chargingchange", update); };
  }, []);
  const chip = (label: string, text: string, state: State, tip: string) => <span title={tip} className="flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className={state === "ok" ? "text-go" : state === "warning" ? "text-destructive" : "text-muted-foreground"}>●</span><b>{label}</b> {text}</span>;
  const audioBad = audioIssue || audio.some((s) => s !== "running") || !!asio?.error || (asio?.underruns ?? 0) > 0;
  return <footer aria-label="System health" className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-t border-border bg-card px-4 py-1.5 text-xs">
    {chip("Audio", audioBad ? "Check output" : audio.length ? "Running" : "Not started", audioBad ? "warning" : audio.length ? "ok" : "unknown", asio ? `${asio.name} · ${asio.queued_ms} ms buffer · ${asio.underruns} underruns${asio.error ? ` · ${asio.error}` : ""}` : "Live audio engine state; hardware detection alone does not verify sound.")}
    {chip("MIDI", midiIssue ? "Missing output" : midiKnown ? `${midiCount} ports` : "Not available", midiIssue ? "warning" : midiKnown && midiCount ? "ok" : "unknown", "Detected MIDI ports; this does not verify the receiving device.")}
    {chip("DMX", dmxStatus.hold ? "Backup hold" : !desktop ? "Windows only" : dmxStatus.failed ? "Send failed" : dmxStatus.fps ? `${dmxStatus.fps} fps sent` : "No recent frames", dmxStatus.failed ? "warning" : desktop && !dmxStatus.hold && dmxStatus.fps ? "ok" : "unknown", "Successful UDP frame batches in the last second; fixture reception is not verified.")}
    {chip("Power", battery ? `${Math.round(battery.level * 100)}%${battery.charging ? " · charging" : " · battery"}` : "Not available", battery ? !battery.charging && battery.level <= 0.2 ? "warning" : "ok" : "unknown", "Battery information reported by this computer; unavailable information stays unknown.")}
    <button type="button" onClick={onDetails} className="ml-auto rounded px-2 py-1 font-semibold hover:bg-secondary">Check show…</button>
  </footer>;
}