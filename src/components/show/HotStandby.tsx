import { useEffect, useRef, useState } from "react";
import type { Peer as PeerT } from "peerjs";
import { supabase } from "@/integrations/supabase/client";
import { isDesktopBundle } from "@/lib/desktop";
import { useTrApp } from "@/lib/show/appI18n";
import { masterLost, masterWsUrl, shouldTakeOver } from "@/lib/show/failover";
import { PEER_PREFIX, isValidCode, type HostMsg, type RemoteState } from "@/lib/show/remote";

const LAN_KEY = "stagecue.backup.lan";
const AUTO_KEY = "stagecue.backup.auto";
const SOUND_KEY = "stagecue.backup.sound";

/** Backup PC: follows the master console (standby cue and every GO/stop) so it can take over mid-show (Pro).
 * The master is reached through the show's cloud code, or directly on the local network in the Windows app. */
export function HotStandby({ showId, showName, cloud, onState, onAudible, onTakeOver }: {
  showId: string;
  showName: string;
  /** False when this PC has no account connection (offline Windows app): only the local network can be used. */
  cloud: boolean;
  onState: (s: RemoteState) => void;
  /** Whether this PC should be heard while it follows along. */
  onAudible: (on: boolean) => void;
  onTakeOver: (auto: boolean) => void;
}) {
  const tr = useTrApp();
  const [status, setStatus] = useState<"connecting" | "synced" | "lost" | "setup">("connecting");
  const [masterShow, setMasterShow] = useState("");
  const [lan, setLan] = useState("");
  const [lanDraft, setLanDraft] = useState("");
  const [auto, setAuto] = useState(false);
  const [audible, setAudible] = useState(false);
  const canLan = isDesktopBundle();
  useEffect(() => {
    const l = localStorage.getItem(LAN_KEY) ?? "";
    setLan(l); setLanDraft(l);
    setAuto(localStorage.getItem(AUTO_KEY) === "1");
    setAudible(localStorage.getItem(SOUND_KEY) === "1");
  }, []);
  const cb = useRef({ onState, onAudible, onTakeOver, auto });
  cb.current = { onState, onAudible, onTakeOver, auto };
  useEffect(() => { cb.current.onAudible(audible); }, [audible]);

  const wsUrl = canLan ? masterWsUrl(lan) : null;
  useEffect(() => {
    let dead = false, last = 0, took = false;
    let peer: PeerT | null = null;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const heard = (s: RemoteState) => { last = Date.now(); setStatus("synced"); setMasterShow(s.showName); cb.current.onState(s); };
    const watch = setInterval(() => {
      const now = Date.now();
      if (masterLost(last, now)) setStatus("lost");
      if (!took && shouldTakeOver(cb.current.auto, last, now)) { took = true; cb.current.onTakeOver(true); }
    }, 500);
    setStatus("connecting");
    if (wsUrl) {
      const open = () => {
        if (dead) return;
        try { ws = new WebSocket(wsUrl); } catch { retry = setTimeout(open, 1500); return; }
        ws.onmessage = (e) => { try { heard(JSON.parse(String(e.data)) as RemoteState); } catch { /* not a state snapshot */ } };
        ws.onclose = () => { if (!dead) retry = setTimeout(open, 1500); };
      };
      open();
    } else if (cloud) {
      (async () => {
        const { data } = await supabase.from("shows").select("remote_code").eq("id", showId).single();
        const code = data?.remote_code;
        if (dead || !code || !isValidCode(code)) { setStatus("lost"); return; }
        const { Peer } = await import("peerjs");
        if (dead) return;
        peer = new Peer();
        const connect = () => {
          if (dead || !peer) return;
          const c = peer.connect(PEER_PREFIX + code, { reliable: true, metadata: { role: "viewer" } });
          c.on("data", (d) => { const m = d as HostMsg; if (m.t === "state") heard(m.s); });
          c.on("close", () => { setStatus("lost"); retry = setTimeout(connect, 1500); });
        };
        peer.on("open", connect);
        peer.on("error", () => { setStatus("lost"); clearTimeout(retry); retry = setTimeout(connect, 2000); });
      })();
    } else setStatus("setup");
    return () => { dead = true; clearTimeout(retry); clearInterval(watch); peer?.destroy(); if (ws) { ws.onclose = null; ws.close(); } };
  }, [showId, wsUrl, cloud]);

  const cls = status === "synced" ? "bg-go text-go-foreground" : status === "lost" ? "animate-pulse bg-destructive text-destructive-foreground" : "bg-standby text-background";
  const headline = status === "synced" ? tr("🛡️ BACKUP · Følger master-pulten (GO er slået fra her)")
    : status === "lost" ? tr("⚠️ MASTER TABT – tryk 'Overtag' for at køre showet herfra")
    : status === "setup" ? tr("🛡️ BACKUP · Skriv master-PC'ens lokale adresse for at forbinde")
    : tr("🛡️ BACKUP · Forbinder til master…");
  const field = "rounded border border-background/40 bg-background px-2 py-1 text-xs font-semibold text-foreground";
  return (
    <div role="status" className={`flex flex-col gap-2 px-4 py-2 text-sm font-black ${cls}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <span className="min-w-0">{headline}{status === "synced" && masterShow && masterShow !== showName ? ` · ${tr("OBS: master kører et andet show")}: ${masterShow}` : ""}</span>
        <button onClick={() => onTakeOver(false)} className="shrink-0 rounded bg-background px-3 py-1 text-foreground">{tr("Overtag")}</button>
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
