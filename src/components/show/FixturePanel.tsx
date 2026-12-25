import { NumericInput } from "./NumericInput";
import { useRef, useState } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import { uid } from "@/lib/show/logic";
import { DMX_DEFAULTS, dmxAddr, dmxLabel, dmxSplit, pct, universeCount } from "@/lib/show/dmx";
import { allProfiles, colorLevels, fixtureColor, fixtureIssues, fixtureLevels, importFixtureFile, nextFreeAddress, parseProfileText, resolveFixtures } from "@/lib/show/fixtures";
import type { Fixture, FixtureProfile, Show } from "@/lib/show/types";

const box = "rounded border border-input bg-background px-2 py-1 text-sm";
const inp = `w-full ${box}`;
const btn = "rounded bg-secondary px-2.5 py-1 text-xs font-semibold hover:bg-accent disabled:opacity-50";

/** One card per lamp: colour, Fuld/Sluk and a slider per channel. `set` receives absolute address → level (0-255). */
export function FixtureControls({ settings, get, set, raw, disabled }: { settings: Show["dmx"]; get: (addr: number) => number; set: (levels: Map<number, number>) => void; raw: boolean; disabled?: boolean }) {
  const tr = useTrApp();
  const list = resolveFixtures(settings);
  if (!list.length) return null;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2" data-testid="fixture-controls">
      {list.map((f) => {
        const color = fixtureColor(f, get);
        return (
          <fieldset key={f.fixture.id} disabled={disabled} aria-label={f.fixture.name} className="min-w-0 rounded border border-border bg-card p-2">
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
              <span className="min-w-0 flex-1 basis-20 truncate text-sm font-semibold" title={f.profile.name}>{f.fixture.name}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{dmxLabel(f.fixture.address)}</span>
              {color && <input type="color" value={color} onChange={(e) => set(colorLevels(f, e.target.value))} aria-label={tr("Farve for {0}", f.fixture.name)} title={tr("Farve")} className="h-7 w-9 shrink-0 cursor-pointer rounded border border-input bg-background p-0.5" />}
              <button type="button" className={btn} onClick={() => set(fixtureLevels(f, true))}>{tr("Fuld")}</button>
              <button type="button" className={btn} onClick={() => set(fixtureLevels(f, false))}>{tr("Sluk")}</button>
            </div>
            {f.channels.map((c) => {
              const v = Math.round(get(c.addr));
              return (
                <label key={c.addr} className="flex items-center gap-2 border-b border-border py-1 text-xs last:border-b-0">
                  <span className="w-20 shrink-0 truncate" title={`${dmxLabel(c.addr)} · ${c.name}`}>{c.name}</span>
                  <input type="range" min={0} max={255} value={v} onChange={(e) => set(new Map([[c.addr, Number(e.target.value)]]))} onDoubleClick={() => set(new Map([[c.addr, 0]]))} className="min-w-0 flex-1 accent-primary" aria-label={`${f.fixture.name} · ${c.name}`} />
                  <span className="w-10 shrink-0 text-right font-mono text-muted-foreground">{raw ? v : `${pct(v)}%`}</span>
                </label>
              );
            })}
          </fieldset>
        );
      })}
    </div>
  );
}

/** Settings → DMX: the lamps on the rig and the show's own lamp types. */
export function FixtureSettings({ show, setShow }: { show: Show; setShow: (s: Show) => void }) {
  const tr = useTrApp();
  const s = { ...DMX_DEFAULTS, ...show.dmx };
  const put = (p: Partial<NonNullable<Show["dmx"]>>) => setShow({ ...show, dmx: { ...s, ...p } });
  const count = universeCount(s);
  const profiles = allProfiles(s);
  const fixtures = Array.isArray(s.fixtures) ? s.fixtures : [];
  const own = Array.isArray(s.profiles) ? s.profiles : [];
  const issues = new Map(fixtureIssues(s).map((i) => [i.id, i.code]));

  const [name, setName] = useState("");
  const [profileId, setProfileId] = useState("gen:rgb");
  const profile = profiles.find((p) => p.id === profileId) ?? profiles[0]!;
  const [uSel, setU] = useState(1);
  const u = Math.min(uSel, count);
  const free = nextFreeAddress(s, u, profile.channels.length);
  const [startSel, setStart] = useState<number | null>(null);
  const start = startSel ?? (free ? dmxSplit(free).ch : 1);
  const [qty, setQty] = useState(1);
  const add = () => {
    const base = name.trim() || profile.name;
    const made: Fixture[] = [];
    for (let i = 0; i < qty; i++) {
      const ch = start + i * profile.channels.length;
      if (ch + profile.channels.length - 1 > 512) break;
      made.push({ id: uid(), name: qty > 1 || !name.trim() ? `${base} ${fixtures.length + i + 1}` : base, profileId: profile.id, address: dmxAddr(u, ch) });
    }
    if (!made.length) return;
    put({ fixtures: [...fixtures, ...made] });
    setName(""); setStart(null); setQty(1);
  };
  const edit = (id: string, p: Partial<Fixture>) => put({ fixtures: fixtures.map((f) => (f.id === id ? { ...f, ...p } : f)) });

  const [typeName, setTypeName] = useState("");
  const [typeText, setTypeText] = useState("");
  const [note, setNote] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const saveType = () => {
    const channels = parseProfileText(typeText);
    if (!typeName.trim() || !channels.length) return;
    const made: FixtureProfile = { id: uid(), name: typeName.trim().slice(0, 60), channels };
    put({ profiles: [...own, made] });
    setProfileId(made.id); setTypeName(""); setTypeText(""); setNote("");
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    const made = importFixtureFile(await f.text(), f.name).map((p) => ({ ...p, id: uid() }));
    if (file.current) file.current.value = "";
    if (!made.length) { setNote(tr("Filen kunne ikke læses som en lampefil.")); return; }
    put({ profiles: [...own, ...made] });
    setProfileId(made[0]!.id);
    setNote(tr("{0} lampetyper importeret", made.length));
  };
  const used = (id: string) => fixtures.some((f) => f.profileId === id);

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-4">
      <div>
        <h3 className="mb-1 text-sm font-semibold">{tr("Lamper")}</h3>
        <p className="mb-2 text-xs text-muted-foreground">{tr("Sæt hver lampe på sin startkanal. Så får kanalerne navne, og lys-cues får farvevælger og skydere pr. lampe.")}</p>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto_auto] sm:items-end">
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Navn")}
            <input className={inp} value={name} placeholder={tr("f.eks. Front venstre")} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Lampetype")}
            <select className={inp} value={profile.id} onChange={(e) => { setProfileId(e.target.value); setStart(null); }}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.channels.length})</option>)}
            </select>
          </label>
          {count > 1 && <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Univers")}
            <select className={`${box} w-full sm:w-20`} value={u} onChange={(e) => { setU(Number(e.target.value)); setStart(null); }}>
              {Array.from({ length: count }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>}
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Startkanal")}
            <NumericInput type="number" min={1} max={512} className={`${box} w-full sm:w-20`} value={start} onChange={(e) => setStart(Math.max(1, Math.min(512, Math.floor(Number(e.target.value)) || 1)))} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">{tr("Antal")}
            <NumericInput type="number" min={1} max={64} className={`${box} w-full sm:w-16`} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(64, Math.floor(Number(e.target.value)) || 1)))} />
          </label>
          <button type="button" className={`${btn} h-8`} disabled={start + profile.channels.length - 1 > 512} onClick={add}>{tr("+ Tilføj lampe")}</button>
        </div>
        <div className="mt-2">
          {!fixtures.length && <p className="rounded border border-dashed border-border p-3 text-sm text-muted-foreground">{tr("Ingen lamper endnu.")}</p>}
          {fixtures.map((f) => {
            const p = profiles.find((x) => x.id === f.profileId);
            const a = dmxSplit(f.address), issue = issues.get(f.id);
            return (
              <div key={f.id} className="flex flex-wrap items-center gap-2 border-b border-border py-1.5 text-sm">
                <input aria-label={tr("Navn på lampe")} className={`${box} min-w-0 flex-1 basis-32`} value={f.name} onChange={(e) => edit(f.id, { name: e.target.value })} />
                <span className="w-36 min-w-0 truncate text-xs text-muted-foreground">{p ? `${p.name} (${p.channels.length})` : tr("Ukendt lampetype")}</span>
                <NumericInput type="number" aria-label={tr("Startkanal")} min={1} max={512} className={`${box} w-20 font-mono`} value={a.ch} onChange={(e) => edit(f.id, { address: dmxAddr(a.u, Math.max(1, Math.min(512, Math.floor(Number(e.target.value)) || 1))) })} />
                <span className="w-16 font-mono text-xs text-muted-foreground">{dmxLabel(f.address)}{p && p.channels.length > 1 ? `–${dmxSplit(f.address + p.channels.length - 1).ch}` : ""}</span>
                {issue && <span className="rounded bg-destructive/15 px-2 py-0.5 text-xs font-semibold text-destructive">{issue === "overlap" ? tr("Overlapper en anden lampe") : tr("Går ud over universet")}</span>}
                <button type="button" className="ml-auto text-xs text-muted-foreground hover:text-destructive" title={tr("Fjern lampe")} aria-label={`${tr("Fjern lampe")}: ${f.name}`} onClick={() => put({ fixtures: fixtures.filter((x) => x.id !== f.id) })}>✕</button>
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="mb-1 text-sm font-semibold">{tr("Egne lampetyper")}</h3>
        <p className="mb-2 text-xs text-muted-foreground">{tr("Skriv lampens kanaler i rækkefølge, eller hent en lampefil fra Open Fixture Library (.json) eller QLC+ (.qxf). Filen læses kun på denne computer.")}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <input aria-label={tr("Navn på lampetype")} className={inp} placeholder={tr("Navn på lampetype")} value={typeName} onChange={(e) => setTypeName(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} disabled={!typeName.trim() || !parseProfileText(typeText).length} onClick={saveType}>{tr("+ Gem lampetype")}</button>
              <button type="button" className={btn} onClick={() => file.current?.click()}>{tr("Importér lampefil…")}</button>
              <input ref={file} type="file" accept=".json,.qxf,.xml" className="hidden" aria-label={tr("Importér lampefil…")} onChange={(e) => void importFile(e.target.files?.[0])} />
            </div>
            {note && <p role="status" className="text-xs text-muted-foreground">{note}</p>}
          </div>
          <textarea aria-label={tr("Kanaler, én pr. linje")} className={`${inp} min-h-24 font-mono`} placeholder={tr("Én kanal pr. linje, f.eks.\nDæmper\nRød\nGrøn\nBlå")} value={typeText} onChange={(e) => setTypeText(e.target.value)} />
        </div>
        {own.map((p) => (
          <div key={p.id} className="flex items-center gap-2 border-b border-border py-1.5 text-sm">
            <span className="min-w-0 flex-1 truncate">{p.name} <span className="text-xs text-muted-foreground">({p.channels.length}) · {p.channels.map((c) => c.name).join(", ")}</span></span>
            <button type="button" className="text-xs text-muted-foreground hover:text-destructive disabled:opacity-40 disabled:hover:text-muted-foreground" disabled={used(p.id)} title={used(p.id) ? tr("Bruges af en lampe") : tr("Slet lampetype")} aria-label={`${tr("Slet lampetype")}: ${p.name}`} onClick={() => put({ profiles: own.filter((x) => x.id !== p.id) })}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
