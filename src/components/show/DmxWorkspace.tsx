import { NumericInput } from "./NumericInput";
import { useEffect, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Grid3X3, Lamp, Lightbulb, List, Play, Plus, SlidersHorizontal, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dmx, DMX_DEFAULTS, dmxAddr, dmxLabel, dmxSplit, pct, universeCount } from "@/lib/show/dmx";
import { captureDmx } from "@/lib/show/dmxWorkspace";
import { dmxNames, resolveFixtures } from "@/lib/show/fixtures";
import { FixtureControls } from "./FixturePanel";
import { flatten } from "@/lib/show/logic";
import { useTrApp } from "@/lib/show/appI18n";
import { isDesktop } from "@/lib/desktop";
import type { DmxCue, Show } from "@/lib/show/types";

const input = "min-w-0 rounded border border-input bg-background px-2 py-1.5 text-sm";

export function DmxWorkspace({ show, selectedId, locked, onSelect, onEdit, onAdd, onFire, onGo, onClose }: {
  show: Show; selectedId: string | null; locked: boolean;
  onSelect: (id: string) => void; onEdit: (id: string, patch: Partial<DmxCue>) => void;
  onAdd: () => void; onFire: (cue: DmxCue) => void; onGo: () => void; onClose: () => void;
}) {
  const tr = useTrApp();
  const t = (_da: string, en: string) => en;
  const [, refresh] = useState(0);
  useEffect(() => dmx.subscribe(() => refresh((n) => (n + 1) % 1000000)), []);
  const [source, setSource] = useState<"cue" | "live">("cue");
  const [view, setView] = useState<"faders" | "grid" | "fixtures">("faders");
  const [bank, setBank] = useState(0);
  const [selectedChannels, setSelectedChannels] = useState<Set<number>>(new Set([1]));
  const [raw, setRaw] = useState(false);
  const [cueList, setCueList] = useState(false);
  const cues = flatten(show).filter((cue): cue is DmxCue => cue.type === "dmx");
  const cue = cues.find((c) => c.id === selectedId) ?? null;
  const settings = { ...DMX_DEFAULTS, ...show.dmx };
  const count = universeCount(settings);
  const [universeSel, setUniverseSel] = useState(1);
  const universe = Math.min(universeSel, count);
  const wire = `${settings.universe}${count > 1 ? `–${settings.universe + count - 1}` : ""}`;
  const pickUniverse = (n: number) => { setUniverseSel(n); setSelectedChannels(new Set([dmxAddr(n, bank * 16 + 1)])); };
  const names = dmxNames(show.dmx);
  const hasFixtures = resolveFixtures(show.dmx).length > 0;
  const values = new Map(cue?.values.map((v) => [v.ch, v.v]) ?? []);
  const get = (ch: number) => source === "live" ? Math.round(dmx.levels[ch] ?? 0) : values.get(ch) ?? 0;
  const editable = !locked && (source === "live" || !!cue);
  const display = (v: number) => raw ? String(v) : `${pct(v)}%`;
  /** Cue values are only stored; nothing is sent until the cue is tested. Live values go straight out. */
  const setLevels = (levels: Map<number, number>) => {
    if (!editable) return;
    const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
    if (source === "live") { for (const [ch, v] of levels) dmx.set(ch, clamp(v)); return; }
    if (!cue) return;
    const next = new Map(cue.values.map((x) => [x.ch, x]));
    for (const [ch, v] of levels) next.set(ch, { ...next.get(ch), ch, v: clamp(v) });
    onEdit(cue.id, { values: [...next.values()].sort((a, b) => a.ch - b.ch) });
  };
  const setChannels = (channels: Iterable<number>, value: number) => setLevels(new Map([...channels].map((ch) => [ch, value])));
  const choose = (ch: number, append: boolean) => {
    setSelectedChannels((previous) => {
      if (!append) return new Set([ch]);
      const next = new Set(previous); if (next.has(ch)) next.delete(ch); else next.add(ch); return next;
    });
    setBank(Math.floor((dmxSplit(ch).ch - 1) / 16));
  };
  const channels = Array.from({ length: view === "grid" ? 512 : 16 }, (_, i) => dmxAddr(universe, view === "grid" ? i + 1 : bank * 16 + i + 1));
  const lit = Array.from(dmx.levels).slice(1, count * 512 + 1).filter((v) => v > 0).length;
  return <section role="dialog" aria-label={tr("DMX arbejdsflade")} className="fixed inset-0 z-[60] flex min-w-0 flex-col bg-background text-foreground"
    onKeyDown={(e) => { if (e.key === " " && (e.target as HTMLElement).closest("button")) e.stopPropagation(); }}>
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-3">
      <Lightbulb className="size-5 text-primary" /><h2 className="text-lg font-bold">DMX</h2>
      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{show.name}</span>
      <span className="text-xs font-semibold text-muted-foreground">{locked ? tr("Show låst") : tr("Redigering")}</span>
      <Button variant="secondary" size="sm" onClick={onGo}><Play />GO</Button>
      <Button variant="destructive" size="sm" onClick={() => dmx.blackout(0)}><Zap />{tr("Blackout")}</Button>
      <Button variant="outline" size="sm" onClick={() => dmx.blackout(2)}>{tr("Fade ud 2 s")}</Button>
      <Button variant="ghost" size="icon" title={tr("Tilbage til pulten")} aria-label={tr("Tilbage til pulten")} onClick={onClose}><X /></Button>
    </header>
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-border bg-card md:w-64 md:border-r md:border-b-0">
        <div className="flex items-center gap-2 border-b border-border p-3"><Button variant="ghost" size="sm" className="flex-1 justify-start" onClick={() => setCueList((v) => !v)}><List />{tr("Lys-cues")} · {cues.length}</Button><Button size="icon" variant="outline" disabled={locked} onClick={onAdd} title={tr("Nyt lys-cue")} aria-label={tr("Nyt lys-cue")}><Plus /></Button></div>
        <div className={`${cueList ? "flex" : "hidden"} max-h-44 flex-col overflow-y-auto md:flex md:max-h-none md:flex-1`}>
          {cues.map((c, i) => <Button key={c.id} variant={cue?.id === c.id ? "secondary" : "ghost"} className="h-auto min-h-12 w-full justify-start rounded-none border-b border-border px-3 py-2 text-left" onClick={() => { onSelect(c.id); setSource("cue"); setCueList(false); }}>
            <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">{c.number || i + 1}</span><span className="min-w-0 flex-1 whitespace-normal break-words">{c.name}</span><span className="text-xs text-muted-foreground">{c.fade}s</span>
          </Button>)}
          {!cues.length && <p className="p-4 text-sm text-muted-foreground">{tr("Ingen lys-cues")}</p>}
        </div>
        <div className="hidden space-y-2 border-t border-border p-4 text-xs text-muted-foreground md:block"><p className="font-semibold text-foreground">{settings.protocol === "sacn" ? "sACN" : "Art-Net"} · {tr("Univers")} {wire}</p><p className="break-all">{settings.host || "Multicast"} · {settings.hz} Hz</p><p>{tr("Aktive kanaler")}: {lit} / {count * 512}</p><p>{isDesktop() ? tr("Windows-output") : tr("Browservisning · intet DMX-netværksoutput")}</p></div>
      </aside>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="flex gap-1" role="group" aria-label={tr("Værdier")}><Button size="sm" variant={source === "cue" ? "secondary" : "ghost"} aria-pressed={source === "cue"} onClick={() => setSource("cue")}>{tr("Cue-værdier")}</Button><Button size="sm" variant={source === "live" ? "secondary" : "ghost"} aria-pressed={source === "live"} onClick={() => setSource("live")}>{tr("Aktuelt lys")}</Button></div>
          <div className="ml-auto flex gap-1" role="group" aria-label={tr("Kanalvisning")}><Button size="icon" variant={view === "faders" ? "secondary" : "ghost"} aria-pressed={view === "faders"} title={tr("Faders")} aria-label={tr("Faders")} onClick={() => setView("faders")}><SlidersHorizontal /></Button><Button size="icon" variant={view === "grid" ? "secondary" : "ghost"} aria-pressed={view === "grid"} title={tr("512-kanals gitter")} aria-label={tr("512-kanals gitter")} onClick={() => setView("grid")}><Grid3X3 /></Button><Button size="icon" variant={view === "fixtures" ? "secondary" : "ghost"} aria-pressed={view === "fixtures"} title={tr("Lamper")} aria-label={tr("Lamper")} onClick={() => setView("fixtures")}><Lamp /></Button></div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={raw} onChange={(e) => setRaw(e.target.checked)} />0–255</label>
        </div>
        {source === "cue" && cue && <fieldset disabled={locked} className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-xs">{tr("Navn")}<input aria-label={tr("Lys-cue navn")} className={`${input} w-full`} value={cue.name} onChange={(e) => onEdit(cue.id, { name: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-xs">{tr("Fade (s)")}<NumericInput aria-label={tr("Fade (s)")} className={`${input} w-20`} type="number" min={0} step={0.1} value={cue.fade} onChange={(e) => onEdit(cue.id, { fade: Math.max(0, Number(e.target.value) || 0) })} /></label>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!cue.full} onChange={(e) => onEdit(cue.id, { full: e.target.checked })} />{tr("Hel scene")}</label>
          <Button size="sm" variant="outline" onClick={() => onEdit(cue.id, { values: captureDmx(dmx.levels, !!cue.full, count, cue.values) })}><Camera />{tr("Fang aktuelt lys")}</Button>
        </fieldset>}
        {count > 1 && view !== "fixtures" && <div className="flex flex-wrap items-center gap-1 border-b border-border px-3 py-2" role="group" aria-label={tr("Univers")}>
          <span className="pr-2 text-xs font-semibold text-muted-foreground">{tr("Univers")}</span>
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => <Button key={n} size="sm" variant={universe === n ? "default" : "outline"} aria-pressed={universe === n} aria-label={`${tr("Univers")} ${n}`} className="min-w-9" onClick={() => pickUniverse(n)}>{n}</Button>)}
        </div>}
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          {view === "faders" && <><Button variant="ghost" size="icon" disabled={bank === 0} title={tr("Forrige kanaler")} aria-label={tr("Forrige kanaler")} onClick={() => setBank((b) => b - 1)}><ChevronLeft /></Button><select aria-label={tr("Kanalbank")} className={input} value={bank} onChange={(e) => setBank(Number(e.target.value))}>{Array.from({ length: 32 }, (_, b) => <option key={b} value={b}>{b * 16 + 1}–{b * 16 + 16}</option>)}</select><Button variant="ghost" size="icon" disabled={bank === 31} title={tr("Næste kanaler")} aria-label={tr("Næste kanaler")} onClick={() => setBank((b) => b + 1)}><ChevronRight /></Button></>}
          {view !== "fixtures" && <><span className="text-xs text-muted-foreground">{selectedChannels.size} {tr("valgt")}</span>
          {[0, 25, 50, 75, 100].map((p) => <Button key={p} variant="outline" size="sm" disabled={!editable || !selectedChannels.size} onClick={() => setChannels(selectedChannels, p * 255 / 100)}>{p}%</Button>)}</>}
          {source === "cue" && cue && <Button variant="secondary" size="sm" className="ml-auto" onClick={() => onFire(cue)}><Play />{tr("Test cue")}</Button>}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {source === "cue" && !cue ? <div className="flex h-full min-h-40 flex-col items-center justify-center gap-4 text-muted-foreground"><Lightbulb className="size-10" /><p>{tr("Vælg et lys-cue")}</p><Button variant="outline" disabled={locked} onClick={onAdd}><Plus />{tr("Nyt lys-cue")}</Button></div> :
            view === "fixtures" ? (hasFixtures ? <FixtureControls settings={show.dmx} raw={raw} disabled={!editable} get={get} set={setLevels} /> : <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 text-center text-muted-foreground"><Lamp className="size-10" /><p>{tr("Ingen lamper sat op endnu. Tilføj dem under Indstillinger → DMX.")}</p></div>) :
            <div className={view === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1" : "grid grid-cols-4 gap-2 sm:grid-cols-8 xl:grid-cols-16"}>
              {channels.map((ch) => <div key={ch} className={`min-w-0 overflow-hidden rounded border ${selectedChannels.has(ch) ? "border-primary bg-accent" : "border-border bg-card"}`}>
                <Button variant="ghost" className="h-auto w-full flex-col gap-0.5 rounded-none px-1 py-2" aria-pressed={selectedChannels.has(ch)} aria-label={`${tr("Vælg kanal")} ${dmxLabel(ch)}`} onClick={(e) => choose(ch, e.shiftKey || e.ctrlKey || e.metaKey)}><span className="font-mono text-xs">{dmxSplit(ch).ch}</span><span className="font-mono text-sm font-bold tabular-nums">{display(get(ch))}</span></Button>
                {view === "faders" && <div className="flex flex-col items-center gap-2 px-1 pb-3">
                  <span title={names[ch] || ""} className="h-8 w-full truncate text-center text-[10px] text-muted-foreground">{names[ch] || "—"}</span>
                  <input type="range" min={0} max={255} step={1} disabled={!editable} value={get(ch)} onChange={(e) => setChannels([ch], Number(e.target.value))} aria-label={`${tr("Kanal")} ${dmxLabel(ch)}`} className="h-48 w-5 accent-primary [direction:rtl] [writing-mode:vertical-lr]" />
                  <NumericInput type="number" min={0} max={raw ? 255 : 100} aria-label={`${tr("Værdi kanal")} ${dmxLabel(ch)}`} disabled={!editable} value={raw ? get(ch) : pct(get(ch))} onChange={(e) => setChannels([ch], Number(e.target.value) * (raw ? 1 : 255 / 100))} className="w-full min-w-0 rounded border border-input bg-background px-1 py-1 text-center font-mono text-xs" />
                  <span className="font-mono text-[10px] text-muted-foreground">{tr("Ud")}: {display(Math.round(dmx.levels[ch] ?? 0))}</span>
                </div>}
              </div>)}
            </div>}
        </div>
        <footer className="flex flex-wrap justify-between gap-2 border-t border-border bg-card px-4 py-2 text-xs text-muted-foreground"><span>{source === "cue" ? `${cue?.name ?? "—"} · ${cue?.values.length ?? 0} ${tr("kanaler")}` : `${tr("Aktuelt lys")} · ${lit} / ${count * 512}`}</span><span>{settings.protocol === "sacn" ? "sACN" : "Art-Net"} · {tr("Univers")} {wire}</span></footer>
      </main>
    </div>
  </section>;
}