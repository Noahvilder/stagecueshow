import { NumericInput } from "./NumericInput";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import { captureDmx } from "@/lib/show/dmxWorkspace";
import type { DmxCue, Show } from "@/lib/show/types";
import { dmxNames } from "@/lib/show/fixtures";
import { FixtureControls, FixtureSettings } from "./FixturePanel";
import { dmx, parseQuick, pct, DMX_DEFAULTS, DMX_MAX_UNIVERSES, dmxAddr, dmxLabel, dmxSplit, universeCount } from "@/lib/show/dmx";

const inp = "w-full rounded border border-input bg-background px-2 py-1 text-sm";
const btn = "rounded bg-secondary px-2.5 py-1 text-xs font-semibold hover:bg-accent";

function useLevels() {
  const [, force] = useState(0);
  useEffect(() => dmx.subscribe(() => force((n) => (n + 1) % 1e6)), []);
  return dmx.levels;
}
const useRaw = () => useSyncExternalStore((f) => { const h = () => f(); window.addEventListener("stagecue.dmxraw", h); return () => window.removeEventListener("stagecue.dmxraw", h); }, () => localStorage.getItem("stagecue.dmxraw") === "1", () => false);
const setRaw = (v: boolean) => { localStorage.setItem("stagecue.dmxraw", v ? "1" : "0"); window.dispatchEvent(new Event("stagecue.dmxraw")); };
const show255 = (v: number, raw: boolean) => (raw ? String(Math.round(v)) : `${pct(v)}%`);

/** Universe picker; hidden while the show uses a single universe. `lit` marks universes that hold something. */
function UniverseTabs({ count, u, onChange, lit }: { count: number; u: number; onChange: (u: number) => void; lit?: (u: number) => boolean }) {
  const tr = useTrApp();
  if (count < 2) return null;
  return (
    <div role="group" aria-label={tr("Univers")} className="flex flex-wrap items-center gap-1 border-b border-border pb-2">
      <span className="pr-1 text-xs font-semibold text-muted-foreground">{tr("Univers")}</span>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" aria-pressed={u === n} aria-label={tr("Univers {0}", n)} onClick={() => onChange(n)}
          className={`relative min-w-8 rounded border px-2 py-1 text-xs font-semibold ${u === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary hover:bg-accent"}`}>
          {n}{lit?.(n) && <span className={`absolute right-0.5 top-0.5 size-1.5 rounded-full ${u === n ? "bg-primary-foreground" : "bg-primary"}`} />}
        </button>
      ))}
    </div>
  );
}
const inUniverse = (addr: number, u: number) => dmxSplit(addr).u === u;

/** The 512 cells of universe `u`; click/drag to select. `get` gives the level shown per absolute address. */
function Grid({ get, sel, onSel, names, u = 1 }: { get: (ch: number) => number | undefined; sel: Set<number>; onSel: (s: Set<number>) => void; names?: Record<number, string>; u?: number }) {
  const tr = useTrApp();
  const [drag, setDrag] = useState<number | null>(null);
  const range = (a: number, b: number) => { const s = new Set<number>(); for (let c = Math.min(a, b); c <= Math.max(a, b); c++) s.add(c); return s; };
  return (
    <div className="grid select-none gap-px" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(2.4rem, 1fr))" }} onMouseUp={() => setDrag(null)} onMouseLeave={() => setDrag(null)}>
      {Array.from({ length: 512 }, (_, i) => dmxAddr(u, i + 1)).map((ch) => {
        const v = get(ch);
        return (
          <button key={ch} type="button" title={names?.[ch] ? `${dmxLabel(ch)} · ${names[ch]}` : tr("Kanal {0}", dmxLabel(ch))}
            onMouseDown={(e) => { setDrag(ch); onSel(e.shiftKey || e.ctrlKey ? new Set([...sel, ch]) : new Set([ch])); }}
            onMouseEnter={() => drag !== null && onSel(range(drag, ch))}
            className={`relative h-9 overflow-hidden rounded-sm border text-[10px] leading-none ${sel.has(ch) ? "border-primary ring-1 ring-primary" : "border-border"} ${v === undefined ? "bg-muted/30 text-muted-foreground" : "bg-card"}`}>
            {v !== undefined && <span className="absolute inset-x-0 bottom-0 bg-primary/50" style={{ height: `${(v / 255) * 100}%` }} />}
            <span className="relative block pt-0.5 font-mono">{dmxSplit(ch).ch}</span>
            {v !== undefined && <span className="relative block font-semibold">{pct(v)}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Fader({ ch, v, label, raw, onChange, onRemove, onLabel }: { ch: number; v: number; label?: string | undefined; raw: boolean; onChange: (v: number) => void; onRemove?: () => void; onLabel?: (s: string) => void }) {
  const tr = useTrApp();
  return (
    <div className="flex items-center gap-2 border-b border-border py-1">
      <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">Ch {dmxLabel(ch)}</span>
      {onLabel ? <input className="w-32 shrink-0 rounded border border-input bg-background px-1.5 py-0.5 text-xs" placeholder={tr("Navn")} value={label ?? ""} onChange={(e) => onLabel(e.target.value)} /> : <span className="w-32 shrink-0 truncate text-xs">{label}</span>}
      <input type="range" min={0} max={255} value={Math.round(v)} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={() => onChange(0)} className="min-w-0 flex-1 accent-primary" aria-label={tr("Kanal {0}", dmxLabel(ch))} />
      <NumericInput type="number" min={0} max={raw ? 255 : 100} className="w-14 rounded border border-input bg-background px-1 py-0.5 text-right font-mono text-xs" value={show255(v, raw)}
        onChange={(e) => { const n = parseFloat(e.target.value); if (Number.isFinite(n)) onChange(Math.max(0, Math.min(255, Math.round(raw ? n : (n / 100) * 255)))); }} />
      {onRemove && <button type="button" onClick={onRemove} className="text-xs text-muted-foreground hover:text-destructive" title={tr("Fjern kanal")}>✕</button>}
    </div>
  );
}

function QuickInput({ onApply }: { onApply: (m: Map<number, number> | "clear") => void }) {
  const tr = useTrApp();
  const [q, setQ] = useState(""); const [bad, setBad] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const r = parseQuick(q); if (!r) { setBad(true); return; } setBad(false); onApply(r); setQ(""); }} className="flex gap-2">
      <input className={`${inp} font-mono ${bad ? "border-destructive" : ""}`} placeholder="1-4 @ 80   ·   10 @ 255 dmx   ·   clear" value={q} onChange={(e) => { setQ(e.target.value); setBad(false); }} />
      <button type="submit" className={btn}>{tr("Sæt")}</button>
    </form>
  );
}

/** The 💡 Lys tab of a DMX cue. */
export function DmxCueEditor({ cue, show, set, onFire }: { cue: DmxCue; show: Show; set: (p: Partial<DmxCue>) => void; onFire: () => void }) {
  const tr = useTrApp();
  const raw = useRaw();
  const [grid, setGrid] = useState(false);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const count = universeCount(show.dmx);
  const [uSel, setU] = useState(1);
  const u = Math.min(uSel, count);
  const names = dmxNames(show.dmx);
  const vals = [...cue.values].sort((a, b) => a.ch - b.ch);
  const upd = (m: Map<number, number>) => {
    const map = new Map(cue.values.map((x) => [x.ch, x]));
    for (const [ch, v] of m) map.set(ch, { ...(map.get(ch) ?? { ch }), ch, v });
    set({ values: [...map.values()] });
  };
  const live = (ch: number, v: number) => { upd(new Map([[ch, v]])); dmx.set(ch, v); };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Fade-tid (s)")}
          <NumericInput type="number" step={0.1} min={0} className={`${inp} w-24`} value={cue.fade} onChange={(e) => set({ fade: Math.max(0, Number(e.target.value) || 0) })} />
        </label>
        <label className="flex items-center gap-2 pb-1 text-sm" title={tr("Til: alle kanaler som ikke står i cuet går til 0. Fra: kun kanalerne i cuet ændres.")}>
          <input type="checkbox" checked={!!cue.full} onChange={(e) => set({ full: e.target.checked })} /> {tr("Hel scene (sluk resten)")}
        </label>
        <label className="flex items-center gap-2 pb-1 text-sm"><input type="checkbox" checked={raw} onChange={(e) => setRaw(e.target.checked)} /> {tr("Vis 0-255")}</label>
      </div>
      <UniverseTabs count={count} u={u} onChange={(n) => { setU(n); setSel(new Set()); }} lit={(n) => cue.values.some((x) => inUniverse(x.ch, n))} />
      <QuickInput onApply={(r) => (r === "clear" ? set({ values: [] }) : upd(new Map([...r].map(([c, v]) => [dmxAddr(u, c), v]))))} />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn} onClick={() => upd(new Map(vals.map((x) => [x.ch, 255])))}>{tr("Alle fuld")}</button>
        <button type="button" className={btn} onClick={() => upd(new Map(vals.map((x) => [x.ch, 0])))}>{tr("Alle 0")}</button>
        <button type="button" className={btn} title={tr("Kopiér alle kanaler som er tændt lige nu ind i cuet")} onClick={() => set({ values: captureDmx(dmx.levels, !!cue.full, count, cue.values) })}>{tr("📸 Fang aktuelt lys")}</button>
        <button type="button" className={btn} onClick={onFire}>{tr("▶ Test cue")}</button>
        <button type="button" className={btn} onClick={() => dmx.blackout(0)}>{tr("Blackout")}</button>
        <button type="button" className={`${btn} ml-auto`} onClick={() => setGrid((g) => !g)}>{grid ? tr("Skjul 512-gitter") : tr("▦ Vis alle 512 kanaler")}</button>
      </div>
      <FixtureControls settings={show.dmx} raw={raw} get={(ch) => cue.values.find((x) => x.ch === ch)?.v ?? 0} set={(m) => { upd(m); for (const [ch, v] of m) dmx.set(ch, v); }} />
      {vals.length === 0 && <p className="rounded border border-dashed border-border p-3 text-sm text-muted-foreground">{tr("Ingen kanaler endnu. Skriv f.eks.")} <span className="font-mono">1-6 @ 100</span> {tr("ovenfor, eller åbn 512-gitteret og vælg kanaler.")}</p>}
      <div>{vals.map((x) => <Fader key={x.ch} ch={x.ch} v={x.v} raw={raw} label={x.label ?? names[x.ch]} onChange={(v) => live(x.ch, v)}
        onLabel={(s) => set({ values: cue.values.map((y) => (y.ch === x.ch ? (s ? { ...y, label: s } : { ch: y.ch, v: y.v }) : y)) })}
        onRemove={() => set({ values: cue.values.filter((y) => y.ch !== x.ch) })} />)}</div>
      {grid && <>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{sel.size ? tr("{0} valgt", sel.size) : tr("Klik eller træk for at vælge kanaler (Shift = tilføj)")}</span>
          {sel.size > 0 && <>{[100, 75, 50, 25, 0].map((p) => <button key={p} type="button" className={btn} onClick={() => upd(new Map([...sel].map((c) => [c, Math.round((p / 100) * 255)])))}>{p}%</button>)}
            <button type="button" className={btn} onClick={() => { set({ values: cue.values.filter((y) => !sel.has(y.ch)) }); }}>{tr("Fjern fra cue")}</button></>}
        </div>
        <Grid u={u} get={(ch) => cue.values.find((x) => x.ch === ch)?.v} sel={sel} onSel={setSel} names={names} />
      </>}
    </div>
  );
}

/** Floating DMX monitor: live 512 levels plus manual test faders. */
export function DmxMonitor({ show }: { show: Show }) {
  const tr = useTrApp();
  const levels = useLevels();
  const raw = useRaw();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const names = dmxNames(show.dmx);
  const s = { ...DMX_DEFAULTS, ...show.dmx };
  const count = universeCount(s);
  const [uSel, setU] = useState(1);
  const u = Math.min(uSel, count);
  const anyLit = (n: number) => { for (let c = dmxAddr(n, 1); c <= dmxAddr(n, 512); c++) if (levels[c]! > 0) return true; return false; };
  return (
    <div className="flex h-full flex-col gap-2 overflow-auto p-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{s.protocol === "sacn" ? "sACN" : "Art-Net"} {tr("· univers")} {s.universe}{count > 1 ? `–${s.universe + count - 1}` : ""} · {s.host || "multicast"}</span>
        <button type="button" className={`${btn} ml-auto`} onClick={() => dmx.blackout(0)}>{tr("Blackout")}</button>
        <button type="button" className={btn} onClick={() => dmx.blackout(2)}>{tr("Fade ud 2s")}</button>
      </div>
      <UniverseTabs count={count} u={u} onChange={(n) => { setU(n); setSel(new Set()); }} lit={anyLit} />
      {sel.size > 0 && <div className="rounded border border-border p-2">
        {[...sel].sort((a, b) => a - b).slice(0, 24).map((ch) => <Fader key={ch} ch={ch} v={levels[ch]!} raw={raw} label={names[ch]} onChange={(v) => dmx.set(ch, v)} />)}
        {sel.size > 24 && <p className="pt-1 text-xs text-muted-foreground">+{sel.size - 24} {tr("flere – sæt dem samlet:")}</p>}
        <div className="flex gap-1.5 pt-1">{[100, 50, 0].map((p) => <button key={p} type="button" className={btn} onClick={() => sel.forEach((c) => dmx.set(c, Math.round((p / 100) * 255)))}>{p}%</button>)}</div>
      </div>}
      <Grid u={u} get={(ch) => (levels[ch]! > 0 || sel.has(ch) ? levels[ch]! : undefined)} sel={sel} onSel={setSel} names={names} />
    </div>
  );
}

/** Settings tab: protocol, address, universe, rate and channel names. */
export function DmxSettingsSection({ show, setShow }: { show: Show; setShow: (s: Show) => void }) {
  const tr = useTrApp();
  const s = { ...DMX_DEFAULTS, ...show.dmx };
  const put = (p: Partial<typeof s>) => setShow({ ...show, dmx: { ...s, ...p } });
  const count = universeCount(s);
  const [nameU, setNameU] = useState(1);
  const [nameCh, setNameCh] = useState(1);
  const nameAddr = dmxAddr(Math.min(nameU, count), nameCh);
  const names = s.names ?? {};
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">{tr("Protokol")}
          <select className={inp} value={s.protocol} onChange={(e) => { const protocol = e.target.value as "artnet" | "sacn"; put({ protocol, host: protocol === "sacn" ? "" : "2.255.255.255" }); }}>
            <option value="artnet">{tr("Art-Net (port 6454)")}</option><option value="sacn">{tr("sACN / E1.31 (port 5568)")}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">{tr("Send til (IP)")}
          <input className={inp} value={s.host} placeholder={s.protocol === "sacn" ? tr("Tom = multicast") : "2.255.255.255"} onChange={(e) => put({ host: e.target.value.trim() })} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">{tr("Antal universer")}
          <select className={inp} value={count} onChange={(e) => put({ universes: Number(e.target.value) })}>
            {Array.from({ length: DMX_MAX_UNIVERSES }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? tr("{0} univers · {1} kanaler", n, n * 512) : tr("{0} universer · {1} kanaler", n, n * 512)}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">{count > 1 ? tr("Første univers") : tr("Univers")}
          <NumericInput type="number" min={1} max={32000} className={inp} value={s.universe} onChange={(e) => put({ universe: Math.max(1, Math.min(32000, Math.floor(Number(e.target.value)) || 1)) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">{tr("Opdatering")}
          <select className={inp} value={s.hz} onChange={(e) => put({ hz: Number(e.target.value) })}><option value={30}>30 Hz</option><option value={40}>40 Hz</option><option value={44}>44 Hz</option></select>
        </label>
      </div>
      {count > 1 && <p className="text-xs text-muted-foreground">{tr("Univers 1–")}{count} {tr("i pulten sendes som")} {s.protocol === "sacn" ? "sACN" : "Art-Net"}{tr("-univers")} {s.universe}–{s.universe + count - 1}{tr(". Kanaler i univers 2 og op skrives som")} <span className="font-mono">2/1</span>, <span className="font-mono">2/2</span> {tr("osv.")}</p>}
      <p className="text-xs text-muted-foreground">{tr("Forbind PC'en med netværkskabel til en DMX-boks (Art-Net/sACN node) eller direkte til lamper med netværksport. Broadcast-adresser som 2.255.255.255 eller 192.168.1.255 når alle bokse på nettet. DMX sendes kun fra Windows-appen.")}</p>
      <div>
        <h3 className="mb-2 text-sm font-semibold">{tr("Kanalnavne")}</h3>
        <div className="mb-2 flex gap-2">
          {count > 1 && <select aria-label={tr("Univers")} className={`${inp} w-28`} value={Math.min(nameU, count)} onChange={(e) => setNameU(Number(e.target.value))}>
            {Array.from({ length: count }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{tr("Univers")} {n}</option>)}
          </select>}
          <NumericInput type="number" aria-label={tr("Kanal")} min={1} max={512} className={`${inp} w-20`} value={nameCh} onChange={(e) => setNameCh(Math.max(1, Math.min(512, Number(e.target.value) || 1)))} />
          <input className={inp} placeholder={tr("f.eks. Frontlys venstre")} value={names[nameAddr] ?? ""} onChange={(e) => { const n = { ...names }; if (e.target.value) n[nameAddr] = e.target.value; else delete n[nameAddr]; put({ names: n }); }} />
        </div>
        {Object.entries(names).map(([ch, n]) => <div key={ch} className="flex gap-2 text-xs"><span className="w-12 font-mono text-muted-foreground">{dmxLabel(Number(ch))}</span><button type="button" className="hover:underline" onClick={() => { const a = dmxSplit(Number(ch)); setNameU(a.u); setNameCh(a.ch); }}>{n}</button></div>)}
      </div>
      <FixtureSettings show={show} setShow={setShow} />
    </div>
  );
}
