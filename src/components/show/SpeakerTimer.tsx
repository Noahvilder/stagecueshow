import { NumericInput } from "./NumericInput";
import { useEffect, useState } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import { speakerClock, speakerPhase } from "@/lib/show/workspace";
import { dmx } from "@/lib/show/dmx";

const COLORS = { green: "bg-emerald-600", yellow: "bg-amber-500", red: "bg-red-600", over: "bg-red-700 animate-pulse" } as const;

export type SpeakerRun = { limit: number; used: number; startedAt: number | null } | null;

export function SpeakerTimer({ onStopAll, locked, onRun }: { onStopAll: () => void; locked: boolean; onRun?: (r: SpeakerRun) => void }) {
  const tr = useTrApp();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [used, setUsed] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => { if (startedAt === null) return; const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, [startedAt]);
  useEffect(() => { onRun?.(startedAt === null && used === 0 ? null : { limit: minutes * 60, used, startedAt }); }, [minutes, used, startedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const elapsed = used + (startedAt !== null ? (Date.now() - startedAt) / 1000 : 0);
  const remaining = minutes * 60 - elapsed;
  const phase = speakerPhase(remaining);
  const btn = "rounded border border-border bg-background px-3 py-1.5 text-sm font-semibold hover:bg-accent disabled:opacity-50";
  if (!open) return <div className="border-b border-border px-3 py-1.5"><button className="text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={() => setOpen(true)}>{tr("⏱️ Talertimer & hurtigknapper ▸")}</button></div>;
  return (
    <div className="space-y-2 border-b border-border p-3">
      <div className="flex items-center justify-between"><span className="text-xs font-semibold text-muted-foreground">{tr("⏱️ Talertimer")}</span><button className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setOpen(false)}>{tr("Skjul ▾")}</button></div>
      <div data-testid="speaker-clock" className={`rounded-md py-3 text-center font-mono text-4xl font-bold text-white ${COLORS[phase]}`}>{speakerClock(remaining)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-xs">{tr("Minutter")}<NumericInput aria-label={tr("Minutter")} type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))} className="w-16 rounded border border-input bg-background px-2 py-1 text-sm" /></label>
        {startedAt === null
          ? <button className={btn} onClick={() => setStartedAt(Date.now())}>{tr("▶ Start")}</button>
          : <button className={btn} onClick={() => { setUsed(elapsed); setStartedAt(null); }}>{tr("⏸ Pause")}</button>}
        <button className={btn} onClick={() => { setUsed(0); setStartedAt(null); }}>{tr("↺ Nulstil")}</button>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border pt-2">
        <button className={btn} disabled={locked} onClick={onStopAll}>{tr("■ Stop al lyd")}</button>
        <button className={btn} disabled={locked} onClick={() => dmx.blackout(2)}>{tr("🌑 Blackout (2 s)")}</button>
      </div>
      <p className="text-[11px] text-muted-foreground">{tr("Gul ved 2 min tilbage, rød ved 30 sek.")}</p>
    </div>
  );
}
