import { useEffect, useRef, useState } from "react";
import type { DataConnection, Peer as PeerT } from "peerjs";
import { supabase } from "@/integrations/supabase/client";
import { isDesktopBundle } from "@/lib/desktop";
import { useTrApp } from "@/lib/show/appI18n";
import { MASTER_TIMEOUT_MS, linkStatus, masterLost, masterWsUrl, shouldTakeOver, type LinkStatus } from "@/lib/show/failover";
import { PEER_PREFIX, isValidCode, normCode, type HostMsg, type RemoteState } from "@/lib/show/remote";

const LAN_KEY = "stagecue.backup.lan";
const CODE_KEY = "stagecue.backup.code";
const AUTO_KEY = "stagecue.backup.auto";
const SOUND_KEY = "stagecue.backup.sound";
type Link = "lan" | "net";

/** Backup PC: follows the master console (standby cue and every GO/stop) so it can take over mid-show (Pro).
 * Two independent links run side by side: the local network (Windows app) and the internet, found through the
 * show's own code or a code typed by hand. The master only counts as lost when every link has gone quiet. */
export function HotStandby({ showId, showName, cloud, onState, onAudible, onTakeOver }: {
  showId: string;
  showName: string;
  /** False when this PC has no account connection (offline Windows app): the show's code cannot be looked up. */
  cloud: boolean;
  onState: (s: RemoteState) => void;
  /** Whether this PC should be heard while it follows along. */
  onAudible: (on: boolean) => void;
  onTakeOver: (auto: boolean) => void;
}) {
  const tr = useTrApp();
  const [masterShow, setMasterShow] = useState("");
  const [lan, setLan] = useState("");
  const [lanDraft, setLanDraft] = useState("");
  const [code, setCode] = useState("");
  const [codeDraft, setCodeDraft] = useState("");
  const [auto, setAuto] = useState(false);
  const [audible, setAudible] = useState(false);
  const [heardAt, setHeardAt] = useState<Record<Link, number>>({ lan: 0, net: 0 });
  const [now, setNow] = useState(() => Date.now());
  const canLan = isDesktopBundle();
  useEffect(() => {
    const l = localStorage.getItem(LAN_KEY) ?? "";
    const c = localStorage.getItem(CODE_KEY) ?? "";
    setLan(l); setLanDraft(l); setCode(c); setCodeDraft(c);
    setAuto(localStorage.getItem(AUTO_KEY) === "1");
    setAudible(localStorage.getItem(SOUND_KEY) === "1");
  }, []);
  const cb = useRef({ onState, onAudible, onTakeOver, auto });
  cb.current = { onState, onAudible, onTakeOver, auto };
  useEffect(() => { cb.current.onAudible(audible); }, [audible]);

  const last = useRef<Record<Link, number>>({ lan: 0, net: 0 });
  const heard = useRef((link: Link, s: RemoteState) => {
    const t = Date.now();
    last.current[link] = t;
    setHeardAt((h) => ({ ...h, [link]: t })); setNow(t); setMasterShow(s.showName);
    cb.current.onState(s);
  }).current;
  useEffect(() => {
    let took = false;
    const watch = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const newest = Math.max(last.current.lan, last.current.net);
      if (!took && shouldTakeOver(cb.current.auto, newest, t)) { took = true; cb.current.onTakeOver(true); }
    }, 500);
    return () => clearInterval(watch);
  }, []);

  const wsUrl = canLan ? masterWsUrl(lan) : null;
  useEffect(() => {
    if (!wsUrl) return;
    let dead = false;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      if (dead) return;
      try { ws = new WebSocket(wsUrl); } catch { retry = setTimeout(open, 1500); return; }
      ws.onmessage = (e) => { try { heard("lan", JSON.parse(String(e.data)) as RemoteState); } catch { /* not a state snapshot */ } };
      ws.onclose = () => { if (!dead) retry = setTimeout(open, 1500); };
    };
    open();
    // A cable pulled out leaves the socket "open" for minutes: close a silent one so it reconnects by itself.
    const stale = setInterval(() => { if (masterLost(last.current.lan, Date.now())) ws?.close(); }, MASTER_TIMEOUT_MS);
    return () => { dead = true; clearTimeout(retry); clearInterval(stale); last.current.lan = 0; setHeardAt((h) => ({ ...h, lan: 0 })); if (ws) { ws.onclose = null; ws.close(); } };
  }, [wsUrl, heard]);

  const manual = isValidCode(code) ? code : "";
  const netOn = !!manual || cloud;
  useEffect(() => {
    if (!netOn) return;
    let dead = false;
    let peer: PeerT | null = null;
    let conn: DataConnection | null = null;
    let target = "";
    let retry: ReturnType<typeof setTimeout> | undefined;
    const again = (ms: number) => { clearTimeout(retry); if (!dead) retry = setTimeout(() => void connect(), ms); };
    const link = () => {
      if (dead || !peer || !target) return;
      const old = conn; conn = null; old?.close();
      const c = peer.connect(PEER_PREFIX + target, { reliable: true, metadata: { role: "backup" } });
      conn = c;
      c.on("data", (d) => { const m = d as HostMsg; if (m.t === "state") heard("net", m.s); });
      c.on("close", () => { if (conn === c) again(1500); });
    };
    const connect = async () => {
      if (dead) return;
      let found = manual;
      // The master writes its code to the show once it is open: keep asking until it is there.
      if (!found) try { found = (await supabase.from("shows").select("remote_code").eq("id", showId).maybeSingle()).data?.remote_code ?? ""; } catch { found = ""; }
      if (dead) return;
      if (!isValidCode(found)) return again(3000);
      target = found;
      if (peer && !peer.destroyed) { if (peer.disconnected) peer.reconnect(); else link(); return; }
      const { Peer } = await import("peerjs");
      if (dead) return;
      const p = new Peer();
      peer = p;
      p.on("open", link);
      p.on("disconnected", () => { if (!dead && !p.destroyed) again(1000); });
      p.on("error", () => again(2000));
    };
    void connect();
    const stale = setInterval(() => { if (masterLost(last.current.net, Date.now())) again(0); }, MASTER_TIMEOUT_MS);
    return () => { dead = true; clearTimeout(retry); clearInterval(stale); last.current.net = 0; setHeardAt((h) => ({ ...h, net: 0 })); peer?.destroy(); };
  }, [showId, netOn, manual, heard]);

  const links: Record<Link, LinkStatus> = { lan: linkStatus(!!wsUrl, heardAt.lan, now), net: linkStatus(netOn, heardAt.net, now) };
  const status = links.lan === "live" || links.net === "live" ? "synced"
    : masterLost(Math.max(heardAt.lan, heardAt.net), now) ? "lost"
    : !wsUrl && !netOn ? "setup" : "connecting";
  const cls = status === "synced" ? "bg-go text-go-foreground" : status === "lost" ? "animate-pulse bg-destructive text-destructive-foreground" : "bg-standby text-background";
  const headline = status === "synced" ? tr("🛡️ BACKUP · Følger master-pulten (GO er slået fra her)")
    : status === "lost" ? tr("⚠️ MASTER TABT – tryk 'Overtag' for at køre showet herfra")
    : status === "setup" ? tr("🛡️ BACKUP · Skriv master-pultens kode eller lokale adresse for at forbinde")
    : tr("🛡️ BACKUP · Forbinder til master…");
  const linkText: Record<LinkStatus, string> = { off: tr("ikke i brug"), connecting: tr("forbinder…"), live: tr("● forbundet"), lost: tr("⚠ tabt") };
  const both = links.lan === "live" && links.net === "live";
  const field = "rounded border border-background/40 bg-background px-2 py-1 text-xs font-semibold text-foreground";
  const chip = "rounded border border-background/40 px-2 py-0.5";
  return (
    <div role="status" className={`flex flex-col gap-2 px-4 py-2 text-sm font-black ${cls}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <span className="min-w-0">{headline}{status === "synced" && masterShow && masterShow !== showName ? ` · ${tr("OBS: master kører et andet show")}: ${masterShow}` : ""}</span>
        <button onClick={() => onTakeOver(false)} className="shrink-0 rounded bg-background px-3 py-1 text-foreground">{tr("Overtag")}</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        {canLan && <span className={chip}>{tr("Lokalt netværk")}: {linkText[links.lan]}</span>}
        <span className={chip}>{tr("Internet")}: {linkText[links.net]}</span>
        {both && <span>{tr("To forbindelser – den ene må gerne falde ud")}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
        <label className="flex items-center gap-2">
          {tr("Lyd på denne PC")}
          <select aria-label={tr("Lyd på denne PC")} className={field} value={audible ? "on" : "off"} onChange={(e) => { const on = e.target.value === "on"; setAudible(on); localStorage.setItem(SOUND_KEY, on ? "1" : "0"); }}>
            <option value="off">{tr("Lydløs indtil overtagelse")}</option>
            <option value="on">{tr("Spiller med (til A/B-omskifter)")}</option>
          </select>
        </label>
        <label className="flex items-center gap-2" title={tr("Brug kun automatik, når et tabt netværkskabel ikke kan give dobbelt lyd i anlægget.")}>
          <input type="checkbox" checked={auto} onChange={(e) => { setAuto(e.target.checked); localStorage.setItem(AUTO_KEY, e.target.checked ? "1" : "0"); }} />
          {tr("Overtag automatisk, hvis master forsvinder")}
        </label>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = normCode(codeDraft); setCode(v); setCodeDraft(v); localStorage.setItem(CODE_KEY, v); }}>
          <label className="flex items-center gap-2" title={tr("Koden står under Fjernbetjening på master-pulten. Tom = find den selv via showet.")}>
            {tr("Master-pultens kode")}
            <input aria-label={tr("Master-pultens kode")} className={`${field} w-28 font-mono uppercase tracking-widest`} placeholder={cloud ? tr("automatisk") : ""} value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} />
          </label>
          <button type="submit" className="rounded bg-background px-2 py-1 text-foreground">{tr("Brug kode")}</button>
          {code && !manual && <span>{tr("Ugyldig kode")}</span>}
        </form>
        {canLan && (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const v = lanDraft.trim(); setLan(v); localStorage.setItem(LAN_KEY, v); }}>
            <label className="flex items-center gap-2">
              {tr("Masters lokale adresse")}
              <input aria-label={tr("Masters lokale adresse")} className={`${field} w-40`} placeholder="192.168.1.20" value={lanDraft} onChange={(e) => setLanDraft(e.target.value)} />
            </label>
            <button type="submit" className="rounded bg-background px-2 py-1 text-foreground">{tr("Forbind")}</button>
            {lan && !wsUrl && <span>{tr("Ugyldig adresse")}</span>}
          </form>
        )}
      </div>
    </div>
  );
}
