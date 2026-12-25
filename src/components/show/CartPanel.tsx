import { NumericInput } from "./NumericInput";
import { useEffect, useRef, useState } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import type { CartPad, Show } from "@/lib/show/types";
import { ioName } from "@/lib/show/types";
import { slotLabel, slotRef, slots } from "@/lib/show/patch";
import { PAD_COLORS, keyTaken, padForKey, padKeyLabel } from "@/lib/show/cart";

interface Props {
  show: Show;
  pads: CartPad[];
  setPads: (fn: (p: CartPad[]) => CartPad[]) => void;
  locked: boolean;
  outputs: { id: string; label: string }[];
  playing: Set<string>;
  onFire: (p: CartPad) => void;
  onStop: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  /** Fullscreen soundboard: bigger pads, countdown and stop-all. */
  big?: boolean;
  runs?: Map<string, { elapsed: number; duration: number | null }>;
  onStopAll?: () => void;
  onClose?: () => void;
}

const left = (r?: { elapsed: number; duration: number | null }) => {
  if (!r || r.duration == null || !isFinite(r.duration)) return null;
  const s = Math.max(0, Math.ceil(r.duration - r.elapsed));
  return `-${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const inp = "w-full rounded border border-border bg-background px-2 py-1 text-sm";

/** Soundboard grid: tap a pad to play, tap again to stop. Each pad has its own output. */
export function CartPanel({ show, pads, setPads, locked, outputs, playing, onFire, onStop, onAddFiles, big, runs, onStopAll, onClose }: Props) {
  const tr = useTrApp();
  const [edit, setEdit] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hit = (p: CartPad) => (playing.has(p.id) ? onStop(p.id) : onFire(p));
  const hitRef = useRef(hit); hitRef.current = hit;
  const padsRef = useRef(pads); padsRef.current = pads;
  const bigRef = useRef(!!big); bigRef.current = !!big;

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)))) return;
      const p = padForKey(padsRef.current, e.key, bigRef.current);
      if (p) { e.preventDefault(); e.stopPropagation(); hitRef.current(p); }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, []);

  const cur = pads.find((p) => p.id === edit);
  const set = (patch: Partial<CartPad>) => setPads((ps) => ps.map((p) => (p.id === edit ? { ...p, ...patch } : p)));
  const aSlots = slots(show, "audio");

  return (
    <div className={`flex h-full flex-col gap-2 ${big ? "p-4" : "p-2"}`}
      onDragOver={(e) => { if (!locked && e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDrop={(e) => { if (locked) return; e.preventDefault(); onAddFiles(Array.from(e.dataTransfer.files)); }}>
      {big && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border pb-3 sm:flex">
          <h2 className="min-w-0 truncate text-xl font-bold">{tr("🎛️ Lydbræt")}</h2>
          <div className="flex shrink-0 gap-2 sm:ml-auto">
            <button onClick={onStopAll} className="rounded-lg bg-destructive px-4 py-2 font-bold text-destructive-foreground">{tr("■ Stop alle")}</button>
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 font-semibold hover:bg-accent">{tr("Luk fuldskærm")}</button>
          </div>
        </div>
      )}
      <div className={`grid flex-1 gap-2 overflow-auto ${big ? "auto-rows-[minmax(8rem,1fr)] grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3" : "auto-rows-[minmax(4.5rem,1fr)] grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]"}`}>
        {pads.map((p, i) => {
          const on = playing.has(p.id);
          const key = padKeyLabel(pads, i, !!big);
          const t = on ? left(runs?.get(p.id)) : null;
          return (
            <div key={p.id} className="relative">
              <button onClick={() => hit(p)} title={on ? tr("Stop jingle") : tr("Afspil jingle")}
                style={{ borderColor: p.color || "var(--border)", background: on ? p.color || "var(--go)" : undefined }}
                className={`flex h-full w-full flex-col items-start justify-between rounded-lg border-2 bg-secondary p-2 text-left font-semibold transition ${on ? "animate-pulse text-background" : "hover:bg-accent"} ${edit === p.id ? "ring-2 ring-ring" : ""}`}>
                <span className={`line-clamp-2 ${big ? "text-lg" : "text-sm"}`}>{p.name || p.fileName || tr("Tom")}</span>
                {t && <span className={`font-mono font-bold tabular-nums ${big ? "text-3xl" : "text-sm"}`}>{t}</span>}
                <span className="flex w-full justify-between text-xs opacity-75">
                  <span className="truncate">{p.outputId.startsWith("#") ? slotLabel(Number(p.outputId.slice(1)), aSlots[Number(p.outputId.slice(1)) - 1], "audio") : (outputs.find((o) => o.id === p.outputId)?.label ?? "PA")}</span>
                  {key && <kbd className={`rounded bg-background/60 px-1 uppercase ${big ? "text-base" : ""}`}>{key}</kbd>}
                </span>
              </button>
              {!locked && <button onClick={() => setEdit(edit === p.id ? null : p.id)} className="absolute right-1 top-1 rounded bg-background/70 px-1 text-xs" title={tr("Redigér jingle")} aria-label={tr("Redigér jingle")}>✎</button>}
            </div>
          );
        })}
        {!locked && (
          <button onClick={() => fileRef.current?.click()} className="flex items-center justify-center rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground hover:bg-accent" title={tr("Tilføj jingles (eller træk lydfiler herind)")}>
            {tr("+ Tilføj jingle")}
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="audio/*" multiple hidden onChange={(e) => { onAddFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      {cur && !locked && (
        <div className="grid grid-cols-2 gap-2 rounded border border-border p-2 text-sm">
          <label className="col-span-2">{tr("Navn")}<input className={inp} value={cur.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="col-span-2">{tr("Lydudgang")}
            <select className={inp} value={cur.outputId} onChange={(e) => set({ outputId: e.target.value })}>
              <option value="">{tr("PA (standard)")}</option>
              {aSlots.length > 0 && <optgroup label={tr("Nummererede udgange")}>{aSlots.map((sl, i) => <option key={i} value={slotRef(i + 1)}>{slotLabel(i + 1, sl, "audio")}</option>)}</optgroup>}
              {outputs.filter((o) => o.id).map((o) => <option key={o.id} value={o.id}>{ioName(o.label, show.ioAliases?.audio?.[o.id])}</option>)}
            </select>
          </label>
          <label>{tr("Kanal (start)")}<NumericInput type="number" min={1} max={64} className={inp} value={cur.channel ?? 1} onChange={(e) => set({ channel: Math.max(1, Number(e.target.value) || 1) })} /></label>
          <label className="flex items-end gap-1 pb-1"><input type="checkbox" checked={!!cur.mono} onChange={(e) => set({ mono: e.target.checked })} /> {tr("Mono")}</label>
          <label>{tr("Volumen (dB)")}<NumericInput type="number" step={0.5} min={-60} max={12} className={inp} value={cur.volume} onChange={(e) => set({ volume: Number(e.target.value) || 0 })} /></label>
          <label>{tr("Fade ud (s)")}<NumericInput type="number" step={0.1} min={0} className={inp} value={cur.fadeOut} onChange={(e) => set({ fadeOut: Math.max(0, Number(e.target.value) || 0) })} /></label>
          <label>{tr("Tast")}<input maxLength={1} className={inp} value={cur.key ?? ""} placeholder={tr("fx Q")}
            onChange={(e) => { const k = e.target.value.slice(-1); if (!keyTaken(pads, k, cur.id)) set({ key: k || undefined } as Partial<CartPad>); }} /></label>
          <label className="flex items-end gap-1 pb-1"><input type="checkbox" checked={cur.loop} onChange={(e) => set({ loop: e.target.checked })} /> {tr("Loop")}</label>
          <div className="col-span-2 flex flex-wrap gap-1">
            {PAD_COLORS.map((c) => <button key={c} onClick={() => set({ color: c })} style={{ background: c }} className={`h-6 w-6 rounded ${cur.color === c ? "ring-2 ring-ring" : ""}`} aria-label={tr("Farve {0}", c)} />)}
          </div>
          <div className="col-span-2 flex justify-between">
            <button className="text-destructive underline" onClick={() => { onStop(cur.id); setPads((ps) => ps.filter((p) => p.id !== cur.id)); setEdit(null); }}>{tr("Slet jingle")}</button>
            <button className="underline" onClick={() => setEdit(null)}>{tr("Luk")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
