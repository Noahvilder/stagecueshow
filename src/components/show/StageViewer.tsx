import { useEffect, useMemo, useRef, useState } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import type { Peer as PeerT } from "peerjs";
import { PEER_PREFIX, isValidCode, normCode, type HostMsg, type RemoteCmd, type RemoteState } from "@/lib/show/remote";
import { monitorIndex } from "@/lib/show/monitors";

import { MonitorScreen, DISPLAY_DEFAULT, readDisplay, type DisplayPrefs } from "./MonitorScreen";
import { readHist, rememberShow, forgetShow, type Hist } from "@/lib/show/showHistory";
import { Button } from "@/components/ui/button";
import { trackFeature } from "@/lib/track";

const VIEW_KEY = "stagecue.viewer";

export { ChordText } from "./ChordText";

export function StageViewer({ initialCode, initialMonitor }: { initialCode?: string | undefined; initialMonitor?: string }) {
  const tr = useTrApp();
  const [code, setCode] = useState(initialCode ?? "");
  const [target, setTarget] = useState(initialCode && isValidCode(initialCode) ? initialCode : "");
  const [shared, setShared] = useState(false);
  const [state, setState] = useState<RemoteState | null>(null);
  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(t); }, []);
  const stale = online && lastSeen > 0 && tick - lastSeen > 3000;
  const [ui, setUi] = useState(false);
  const [display, setDisplay] = useState<DisplayPrefs>(DISPLAY_DEFAULT);
  useEffect(() => { setDisplay(readDisplay(localStorage.getItem("stagecue.monitor.display"))); }, []);
  const changeDisplay = (patch: Partial<DisplayPrefs>) => setDisplay(p => { const next = readDisplay(JSON.stringify({ ...p, ...patch })); localStorage.setItem("stagecue.monitor.display", JSON.stringify(next)); return next; });
  const [monitorId, setMonitorId] = useState(initialMonitor ?? "");
  const [hist, setHist] = useState<Hist[]>([]);
  useEffect(() => setHist(readHist()), []);
  const monitorRef = useRef(monitorId);
  monitorRef.current = monitorId;
  const connRef = useRef<{ open: boolean; send: (d: RemoteCmd) => void } | null>(null);
  useEffect(() => { if (connRef.current?.open) connRef.current.send({ t: "viewerRole", monitor: monitorId }); }, [monitorId]);
  useEffect(() => {
    const raw = localStorage.getItem(VIEW_KEY);
    let saved: { code?: string; monitor?: string } = {};
    try { const parsed: unknown = raw ? JSON.parse(raw) : {}; if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed; } catch { /* damaged preference */ }
    if (!initialCode && typeof saved.code === 'string' && isValidCode(saved.code)) { setCode(saved.code); setTarget(saved.code); }
    if (!initialMonitor && !initialCode && typeof saved.monitor === 'string') { setMonitorId(saved.monitor); setShared(saved.monitor === ''); }
  }, [initialCode, initialMonitor]);
  useEffect(() => { if (target) localStorage.setItem(VIEW_KEY, JSON.stringify({ code: target, monitor: monitorId })); }, [target, monitorId]);
  useEffect(() => {
    if (!target) return;
    if (state?.showName) trackFeature("monitor.connect", true);
    setHist(rememberShow(target, state?.showName, monitorId));
  }, [target, state?.showName, monitorId]);
  const profile = state?.monitors?.find((m) => m.id === monitorId);
  const viewReady = !!profile || shared;

  // Offline cache: show the last known setlist instantly, even before / without a connection.
  useEffect(() => {
    if (!target) return;
    try { const c = localStorage.getItem("stagecue.viewer.cache." + target); if (c) setState((s) => s ?? JSON.parse(c)); } catch {}
  }, [target]);
  useEffect(() => {
    if (!target) return;
    let peer: PeerT | null = null; let dead = false; let retry: ReturnType<typeof setTimeout>;
    setOnline(false); setLastSeen(0);
    const connect = () => {
      clearTimeout(retry);
      if (dead || !peer) return;
      if (cur) return;
      if (peer.disconnected) { peer.reconnect(); return; }
      const c = peer.connect(PEER_PREFIX + target, { reliable: true, metadata: { role: "viewer" } });
      c.on("open", () => { if (dead || cur !== c) { c.close(); return; } setOnline(true); c.send({ t: "viewerRole", monitor: monitorRef.current }); });
      c.on("data", (d) => { if (dead || cur !== c) return; const m = d as HostMsg; if (m.t === "state") { setState(m.s); setLastSeen(Date.now()); try { localStorage.setItem("stagecue.viewer.cache." + target, JSON.stringify(m.s)); } catch {} } });
      const lost = () => { if (dead || cur !== c) return; cur = null; connRef.current = null; setOnline(false); c.close(); clearTimeout(retry); retry = setTimeout(connect, 1500); };
      c.on("close", lost); c.on("error", lost);
      cur = c; connRef.current = c as unknown as { open: boolean; send: (d: RemoteCmd) => void };
    };
    let cur: { open: boolean; close: () => void } | null = null;
    (async () => {
      const { Peer } = await import("peerjs");
      if (dead) return;
      peer = new Peer();
      peer.on("open", connect);
      peer.on("error", () => { if (dead) return; const old = cur; cur = null; connRef.current = null; old?.close(); setOnline(false); clearTimeout(retry); retry = setTimeout(connect, 2000); });
      peer.on("disconnected", () => { if (!dead) setTimeout(() => { if (!dead && peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1000); });
    })();
    const wake = () => { if (!document.hidden && !cur?.open) connect(); };
    document.addEventListener("visibilitychange", wake); window.addEventListener("online", wake);
    const hb = setInterval(wake, 5000);
    return () => { dead = true; clearTimeout(retry); clearInterval(hb); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake); connRef.current = null; cur?.close(); peer?.destroy(); };
  }, [target]);

  const flat = useMemo(() => (state?.songs ?? []).flatMap(s => s.cues.map(c => ({ ...c, song: s.name }))), [state]);
  const idx = monitorIndex(flat.map(c => c.id), state?.currentId ?? null, state?.standbyId ?? null);
  const cur = flat[idx];
  useEffect(() => { setUi(false); }, [cur?.id]);

  if (!target) return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-foreground">
      <a href="/show" className="web-only absolute left-4 top-4 rounded bg-secondary px-3 py-1.5 text-sm font-semibold">{tr("← Tilbage")}</a>
      <div className="font-mono text-xs font-bold uppercase tracking-[0.4em] text-go">{tr("StageCueShow Monitor")}</div>
      <h1 className="text-3xl font-black">{tr("Scenemonitor")}</h1>
      <p className="text-muted-foreground">{tr("Skriv showets kode (12 tegn) eller scan QR-koden fra pulten")}</p>
      <input autoCapitalize="characters" maxLength={12} value={code} onChange={(e) => setCode(normCode(e.target.value))} className="w-72 rounded border border-border bg-input p-3 text-center font-mono text-2xl tracking-widest" />
      <button disabled={!isValidCode(code)} onClick={() => setTarget(code)} className="rounded bg-go px-6 py-3 text-lg font-bold text-go-foreground disabled:opacity-40">{tr("Forbind")}</button>
      {hist.length > 0 && <div className="mt-6 w-full max-w-sm">
        <div className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Seneste shows")}</div>
        {hist.map((h) => <div key={h.code} className="mb-2 flex items-stretch gap-1">
          <button onClick={() => { setCode(h.code); setMonitorId(h.monitor); setTarget(h.code); }} className="min-w-0 flex-1 rounded bg-secondary p-3 text-left"><div className="truncate text-lg font-bold">{h.name}</div><div className="font-mono text-xs text-muted-foreground">{h.code} · {new Date(h.at).toLocaleDateString()}</div></button>
          <button aria-label={tr("Fjern {0}", h.name)} onClick={() => setHist(forgetShow(h.code))} className="rounded bg-secondary px-3 text-muted-foreground hover:text-destructive">✕</button>
        </div>)}
      </div>}
    </div>
  );

  if (!viewReady) return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-foreground">
      <a href="/show" className="web-only absolute left-4 top-4 rounded bg-secondary px-3 py-1.5 text-sm font-semibold">{tr("← Tilbage")}</a>
      <div className={`text-sm font-bold ${online ? "text-go" : "text-destructive"}`}>{stale ? tr("◐ Venter på signal…") : online ? tr("● Forbundet · {0}", state?.showName ?? "") : tr("○ Forbinder…")}</div>
      <h1 className="text-3xl font-black">{tr("Vælg din rolle på scenen")}</h1>
      <button onClick={() => { localStorage.removeItem(VIEW_KEY); setHist(readHist()); setTarget(""); setState(null); }} className="text-sm text-muted-foreground underline">{tr("⇄ Skift show (seneste shows)")}</button>
      {state?.monitors?.map((m) => <Button key={m.id} variant="secondary" className="h-auto min-h-16 w-full max-w-sm whitespace-normal p-4 text-xl font-bold" onClick={() => { setMonitorId(m.id); setShared(false); }}>{m.name}</Button>)}
      {!state?.monitors?.length && <p className="text-muted-foreground">{online ? tr("Pulten har ingen roller endnu – teknikeren opretter dem under Indstillinger.") : tr("Venter på pulten…")}</p>}
      <button onClick={() => { setMonitorId(""); setShared(true); }} className="text-sm text-muted-foreground underline">{tr("Ingen rolle – vis fælles tekst")}</button>

      <a href={`/remote?code=${target ?? ""}`} className="mt-8 text-xs text-muted-foreground/60 hover:text-muted-foreground">{tr("Afvikler? Styr showet herfra →")}</a>
    </div>
  );

  const full = () => document.documentElement.requestFullscreen?.().catch(() => {});
  return <div className="relative h-dvh overflow-hidden bg-background text-foreground">
    <MonitorScreen rows={flat} idx={idx} monitor={profile?.id} nextLabel={state?.monitorNextLabel ?? "Scene"} prefs={display} onManualScroll={() => { if (display.speed) changeDisplay({ speed: 0 }); }} />
    {(!online || stale) && <div role="status" className="absolute left-3 top-2 rounded bg-background/90 px-2 text-xs text-destructive">{stale ? "Waiting for signal…" : "Connection lost – showing last known stage text; reconnecting…"}</div>}
    <button type="button" aria-label="Monitor menu" onClick={() => setUi(true)} className="absolute bottom-2 right-2 rounded bg-background/50 px-2 py-1 text-sm text-muted-foreground">☰</button>
    {ui && <section role="dialog" aria-label="Monitor display settings" className="absolute bottom-2 right-2 flex max-h-[90dvh] w-[min(24rem,calc(100%-1rem))] flex-col gap-3 overflow-auto rounded border border-border bg-card p-4 text-sm">
      <div className="flex items-center justify-between"><b>{profile?.name ?? "Shared"} · Display</b><button aria-label="Close monitor menu" onClick={() => setUi(false)}>✕</button></div>
      <label className="flex flex-col gap-1">Text size<input aria-label="Text size" type="range" min="16" max="120" value={display.size} onChange={e => changeDisplay({ size: +e.target.value })} /></label>
      <label className="flex flex-col gap-1">Line spacing<input aria-label="Line spacing" type="range" min="1" max="2.5" step="0.05" value={display.line} onChange={e => changeDisplay({ line: +e.target.value })} /></label>
      <div className="flex flex-wrap gap-3">{([['bg', 'Background color'], ['text', 'Text color'], ['chord', 'Chord color']] as const).map(([key, name]) => <label key={key} className="flex flex-col gap-1">{name}<input type="color" aria-label={name} value={display[key]} onChange={e => changeDisplay({ [key]: e.target.value })} /></label>)}</div>
      <button className="rounded bg-secondary p-2" onClick={() => changeDisplay(DISPLAY_DEFAULT)}>Reset display</button>
      <label className="flex items-center gap-2"><input type="checkbox" checked={display.speed > 0} onChange={e => changeDisplay({ speed: e.target.checked ? 20 : 0 })} />Autoscroll</label>
      <label className="flex flex-col gap-1">Scroll speed (pixels/second)<input aria-label="Scroll speed" type="range" min="0" max="100" value={display.speed} onChange={e => changeDisplay({ speed: +e.target.value })} /></label>
      <p className="text-xs text-muted-foreground">Manual scrolling pauses autoscroll. Each new cue returns to the top. Display settings stay on this device.</p>
      <Button variant="secondary" onClick={full}>Full screen</Button>
      <Button variant="secondary" onClick={() => { if (confirm("Change stage monitor role?")) { setMonitorId(""); setShared(false); setUi(false); } }}>Change role</Button>
      <Button variant="secondary" onClick={() => { if (confirm("Disconnect and change show?")) { localStorage.removeItem(VIEW_KEY); setTarget(""); setState(null); setUi(false); } }}>Change show</Button>
    </section>}
  </div>;
}
