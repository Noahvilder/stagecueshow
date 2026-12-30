import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import { Button } from "@/components/ui/button";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import type { DataConnection, Peer as PeerT } from "peerjs";
import { isDesktop } from "@/lib/desktop";
import { PEER_PREFIX, makeCode, isValidCode, type RemoteCmd, type RemoteState } from "@/lib/show/remote";

const CODE_KEY = "stagecue.remotecode";

export function RemoteHost({ showId, state, onCmd, getAudio, renderPanel, onBackups }: { showId: string; state: RemoteState; onCmd: (c: RemoteCmd) => void; getAudio: (cueId: string) => Promise<Blob | undefined>; renderPanel?: (panel: ReactNode) => ReactNode; /** How many backup PCs are following this console right now. */ onBackups?: (n: number) => void }) {
  const tr = useTrApp();
  const audioRef = useRef(getAudio);
  audioRef.current = getAudio;
  const [code, setCode] = useState<string | null>(null);
  const [status, setStatus] = useState(tr("Starter…"));
  const [count, setCount] = useState(0);
  const [qr, setQr] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [monitor, setMonitor] = useState("");
  const [connectionMode, setConnectionMode] = useState<"online" | "local">("online");
  useEffect(() => { if (localStorage.getItem("stagecue.monitor.connection") === "local") setConnectionMode("local"); }, []);
  const [monitorQr, setMonitorQr] = useState("");
  const conns = useRef(new Set<DataConnection>());
  const roles = useRef(new Map<DataConnection, string>());
  const [roleCount, setRoleCount] = useState<Record<string, number>>({});
  const recount = () => { const r: Record<string, number> = {}; roles.current.forEach((m) => { r[m] = (r[m] ?? 0) + 1; }); setRoleCount(r); };
  const backups = useRef(new Set<DataConnection>());
  const [backupCount, setBackupCount] = useState(0);
  const backupsRef = useRef(onBackups);
  backupsRef.current = onBackups;
  const countBackups = () => { setBackupCount(backups.current.size); backupsRef.current?.(backups.current.size); };
  const cmdRef = useRef(onCmd);
  cmdRef.current = onCmd;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let dead = false;
    // Fast kode pr. show: genbrug den gemte kode, så telefoner altid kan finde showet igen.
    supabase.from("shows").select("remote_code").eq("id", showId).single().then(({ data }) => {
      if (dead) return;
      const key = CODE_KEY + "." + showId;
      const c = [data?.remote_code, localStorage.getItem(key)].find((x): x is string => !!x && isValidCode(x));
      setCode(c ?? makeCode());
    });
    return () => { dead = true; };
  }, [showId]);

  useEffect(() => {
    if (!code || !enabled) return;
    let peer: PeerT | null = null;
    let dead = false;
    let retry: ReturnType<typeof setTimeout>;
    const url = `${location.origin}/remote?code=${code}`;
    QRCode.toDataURL(url, { margin: 1, width: 220 }).then(setQr);
    const start = async () => {
      const { Peer } = await import("peerjs");
      if (dead) return;
      peer = new Peer(PEER_PREFIX + code);
      peer.on("open", () => setStatus(tr("Klar – venter på telefon")));
      peer.on("connection", (conn) => {
        const isBackup = conn.metadata?.role === "backup";
        // A backup PC only listens, exactly like a scene monitor.
        const viewer = isBackup || conn.metadata?.role === "viewer";
        // Admin-lås: fjernbetjening kræver login som samme bruger som pulten.
        let authed: Promise<boolean> = Promise.resolve(viewer);
        if (!viewer) {
          const token = typeof conn.metadata?.token === "string" ? conn.metadata.token : "";
          authed = token ? Promise.all([supabase.auth.getUser(token), supabase.auth.getUser()]).then(([a, b]) => !!a.data.user && a.data.user.id === b.data.user?.id).catch(() => false) : Promise.resolve(false);
        }
        conn.on("open", async () => {
          if (!(await authed)) { conn.send({ t: "denied" }); setTimeout(() => conn.close(), 300); return; }
          conns.current.add(conn);
          if (isBackup) { backups.current.add(conn); countBackups(); }
          setCount(conns.current.size - backups.current.size);
          conn.send({ t: "state", s: stateRef.current });
        });
        conn.on("data", async (d) => {
          const c = d as RemoteCmd;
          if (c.t === "viewerRole") { if (viewer) { roles.current.set(conn, c.monitor); recount(); } return; }
          if (viewer) return;
          if (!viewer && !(await authed)) return;
          if (c.t === "getAudio") {
            const b = await audioRef.current(c.id).catch(() => undefined);
            conn.send({ t: "audio", id: c.id, mime: b?.type || "audio/mpeg", buf: b ? await b.arrayBuffer() : null });
          } else cmdRef.current(c);
        });
        conn.on("close", () => { conns.current.delete(conn); roles.current.delete(conn); recount(); if (backups.current.delete(conn)) countBackups(); setCount(conns.current.size - backups.current.size); });
      });
      peer.on("disconnected", () => { setStatus(tr("Genforbinder…")); if (!dead) setTimeout(() => { if (!dead && peer && !peer.destroyed) peer.reconnect(); }, 1000); });
      peer.on("error", (e) => {
        setStatus(e.type === "unavailable-id" ? tr("Backup: en anden pult kører koden – overtager automatisk hvis den falder ud") : tr("Fejl: ") + e.type);
        if (e.type !== "peer-unavailable") {
          peer?.destroy();
          retry = setTimeout(start, 3000);
        }
      });
    };
    start();
    return () => { dead = true; clearTimeout(retry); peer?.destroy(); conns.current.clear(); roles.current.clear(); setRoleCount({}); setCount(0); if (backups.current.size) { backups.current.clear(); countBackups(); } };
  }, [code, enabled]);

  useEffect(() => {
    if (code) localStorage.setItem(CODE_KEY + "." + showId, code);
    if (code && enabled) supabase.from("shows").update({ remote_code: code }).eq("id", showId).then(() => {});
  }, [code, enabled, showId]);

  useEffect(() => {
    conns.current.forEach((c) => c.open && c.send({ t: "state", s: state }));
  }, [state]);
  // Heartbeat: phones show "waiting for signal" if this stops.
  useEffect(() => { const t = setInterval(() => conns.current.forEach((c) => c.open && c.send({ t: "state", s: stateRef.current })), 2000); return () => clearInterval(t); }, []);

  // Lokal Wi-Fi-monitor (kun Windows-appen): virker uden internet.
  const [local, setLocal] = useState<{ url: string; qr: string; n: number } | null>(null);
  useEffect(() => {
    const t = (window as unknown as { __TAURI_INTERNALS__?: { invoke: (c: string, a?: unknown) => Promise<unknown> } }).__TAURI_INTERNALS__;
    if (!isDesktop() || !t) return;
    let dead = false;
    let base = "";
    t.invoke("local_info").then(async (r) => {
      const i = r as { ip: string; port: number };
      if (dead || !i.ip) return;
      base = `http://${i.ip}:${i.port}/`;
      const qr = await QRCode.toDataURL(base, { margin: 1, width: 220 });
      if (!dead) setLocal({ url: base, qr, n: 0 });
    }).catch(() => {});
    const push = () => t.invoke("local_state", { json: JSON.stringify(stateRef.current) }).then((n) => { if (!dead && base) setLocal((l) => (l && l.n !== n ? { ...l, n: n as number } : l)); }).catch(() => {});
    push();
    const iv = setInterval(push, 1000);
    return () => { dead = true; clearInterval(iv); };
  }, []);
  const localUrl = local ? local.url + (monitor ? `?monitor=${encodeURIComponent(monitor)}` : "") : "";
  const [localQr, setLocalQr] = useState("");
  useEffect(() => { let dead = false; setLocalQr(""); if (localUrl) QRCode.toDataURL(localUrl, { margin: 1, width: 220 }).then(qr => { if (!dead) setLocalQr(qr); }).catch(() => {}); return () => { dead = true; }; }, [localUrl]);

  const newCode = () => { if (confirm(tr("Ny kode afbryder alle parrede telefoner og monitors. Fortsæt?"))) setCode(makeCode()); };

  useEffect(() => {
    let dead = false;
    setMonitorQr("");
    if (code && enabled) QRCode.toDataURL(`${location.origin}/view?code=${code}&monitor=${encodeURIComponent(monitor)}`, { margin: 1, width: 220 }).then((url) => { if (!dead) setMonitorQr(url); }).catch(() => {});
    return () => { dead = true; };
  }, [code, monitor, enabled]);

  const panel = (
    <div className="flex flex-col items-center gap-3 p-3 text-center">
      <div className={`w-full rounded px-2 py-1 text-sm font-bold ${count ? "bg-go text-go-foreground" : "bg-muted"}`}>
        {count ? (count > 1 ? tr("● {0} telefoner forbundet", count) : tr("● 1 telefon forbundet")) : status}
      </div>
      {backupCount > 0 && <div className="w-full rounded bg-go px-2 py-1 text-sm font-bold text-go-foreground">{tr("🛡️ Backup-PC følger med")}</div>}
      {(state.monitors?.length ?? 0) > 0 && <div className="w-full rounded border border-border p-2 text-left text-sm">
        <div className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Forbundne scenemonitors")}</div>
        {[...(state.monitors ?? []), { id: "", name: tr("Fælles / ingen rolle") }].map((m) => { const n = roleCount[m.id] ?? 0; return <div key={m.id} className="flex justify-between"><span>{m.name}</span><span className={n ? "font-bold text-go" : "text-muted-foreground"}>{n ? tr("● {0} online", n) : "–"}</span></div>; })}
      </div>}
      {enabled && qr && <img src={qr} alt={tr("QR-kode til telefon")} className="rounded bg-foreground p-1" width={200} height={200} />}
      <div className="text-xs text-muted-foreground">{tr("Scan én gang – telefonen husker showet og forbinder selv næste gang. Koden er fast for dette show:")}</div>
      <div className="font-mono text-4xl font-black tracking-[0.3em] text-standby">{code}</div>
      <div className="flex gap-2">
        <button onClick={newCode} className="rounded bg-secondary px-3 py-1 text-xs font-semibold">{tr("Ny kode")}</button>
        <button onClick={() => setEnabled((e) => !e)} className="rounded bg-secondary px-3 py-1 text-xs font-semibold">{enabled ? tr("Slå fra") : tr("Slå til")}</button>
      </div>
      <section className="flex w-full flex-col gap-3 border-t border-border pt-3">
        <h3 className="font-bold">Stage monitor connection</h3>
        <div role="group" aria-label="Stage monitor connection" className="flex gap-2">{([['online', 'Online · Internet'], ['local', 'Offline · Local Wi-Fi']] as const).map(([value, label]) => <button key={value} aria-pressed={connectionMode === value} className={`flex-1 rounded px-3 py-2 text-sm font-bold ${connectionMode === value ? 'bg-standby text-standby-foreground' : 'bg-secondary'}`} onClick={() => { setConnectionMode(value); localStorage.setItem('stagecue.monitor.connection', value); }}>{label}</button>)}</div>
        <select aria-label="Stage monitor role" value={monitor} onChange={e => setMonitor(e.target.value)} className="rounded border border-input bg-input p-2"><option value="">Shared</option>{state.monitors?.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        {connectionMode === 'local' && !local ? <p role="status" className="text-sm text-muted-foreground">Local Wi-Fi hosting requires the Windows app. On another device, use the PC's network address, not localhost.</p> : (() => {
          const href = connectionMode === 'local' ? localUrl : code && enabled ? `/view?code=${code}&monitor=${encodeURIComponent(monitor)}` : '';
          const image = connectionMode === 'local' ? localQr : monitorQr;
          return <><p role="status" className="text-sm">{connectionMode === 'local' ? `${local?.n ?? 0} monitors connected on local Wi-Fi` : `${Object.values(roleCount).reduce((n, value) => n + value, 0)} stage monitors connected online · ${status}`}</p>{href && <a href={href} target="_blank" rel="noreferrer" className="break-all text-sm font-bold text-standby underline">Open stage monitor</a>}{image && <img src={image} width={200} height={200} alt="Stage monitor QR code" className="mx-auto" />}<Button variant="secondary" disabled={!href || (connectionMode === 'online' && !enabled)} onClick={() => navigator.clipboard.writeText(connectionMode === 'local' ? href : new URL(href, location.origin).href).catch(() => {})}>Copy monitor link</Button><p className="text-xs text-muted-foreground">{connectionMode === 'local' ? 'PC and monitors must use the same network. No internet required. Existing internet and backup connections are not disconnected.' : 'Internet is required on both PC and monitor. Changing this selection changes the link you share; existing connections stay connected.'}</p></>;
        })()}
      </section>
    </div>
  );
  return renderPanel ? renderPanel(panel) : panel;
}
