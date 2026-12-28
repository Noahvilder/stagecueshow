import { NumericInput } from "./NumericInput";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTrApp, loc } from "@/lib/show/appI18n";
import { loadShow, saveShow } from "@/lib/show/localShows";
import { DEFAULT_TYPE_COLORS, TYPE_LABEL, cueColor, emptyShow, ensureNumbers, newCue, newMidiMsg, parseShow, uid, MIDI_KINDS, midiKindInfo, noteName } from "@/lib/show/logic";
import type { Cue, CueType, Follow, MidiMsg, Show } from "@/lib/show/types";
import { LfoEditor } from "./LfoEditor";
import { MonitorEditor } from "./MonitorEditor";
import { MonitorNotes } from "./MonitorNotes";

const TYPES: CueType[] = ["audio", "midi", "fade", "stop", "pause", "wait", "memo", "group"];
const CHILD_TYPES: CueType[] = ["audio", "midi", "fade", "stop", "pause", "wait", "memo"];
const FOLLOW: Record<Follow, string> = loc({ manual: "Manuel GO", withStart: "Auto ved start", afterEnd: "Auto ved slut" });
const inp = "h-12 w-full rounded-lg border border-border bg-input px-3 text-base outline-hidden";
const lbl = "text-xs font-bold text-muted-foreground";

/**
 * Phone show editor: the cue list is the main screen, each cue opens on its own page.
 * Saves to the cloud and, when connected, pushes live to the PC. `transport` is the small GO/Stop pair.
 */
export function MobileBuilder({ showId, connected, push, ports, testMidi, transport, onEditing }: { showId: string; connected: boolean; push: (s: Show) => void; ports: string[]; testMidi: (m: MidiMsg) => void; transport?: ReactNode; onEditing?: (open: boolean) => void }) {
  const tr = useTrApp();
  const [show, setShow] = useState<Show | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ kind: "add" } | { kind: "song"; id: string } | null>(null);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [saved, setSaved] = useState<"ok" | "saving" | "error">("ok");
  const dirty = useRef(false);
  const pushRef = useRef(push);
  pushRef.current = push;
  const editingRef = useRef(onEditing);
  editingRef.current = onEditing;

  useEffect(() => {
    loadShow(showId).then((data) => {
      if (!data) return;
      let s: Show;
      try { s = parseShow(JSON.stringify({ ...emptyShow(), ...(data.data as object), name: data.name })); } catch { s = { ...emptyShow(), name: data.name }; }
      setShow(s);
    });
  }, [showId]);

  useEffect(() => {
    if (!show || !dirty.current) return;
    setSaved("saving");
    const t = setTimeout(async () => {
      if (connected) pushRef.current(show);
      const ok = await saveShow(showId, show.name, show);
      setSaved(ok ? "ok" : "error");
    }, 600);
    return () => clearTimeout(t);
  }, [show, showId, connected]);

  const hit = show?.songs.flatMap((s) => s.cues.map((c) => ({ c, s }))).find((x) => x.c.id === editId) ?? null;
  const open = !!hit;
  useEffect(() => { editingRef.current?.(open); }, [open]);
  useEffect(() => () => editingRef.current?.(false), []);

  if (!show) return <div className="p-6 text-center text-muted-foreground">{tr("Henter show…")}</div>;

  const edit = (f: (s: Show) => Show) => { dirty.current = true; setShow((s) => (s ? ensureNumbers(f(s)) : s)); };
  const updSong = (id: string, f: (cues: Cue[]) => Cue[], name?: string) =>
    edit((s) => ({ ...s, songs: s.songs.map((sg) => (sg.id === id ? { ...sg, name: name ?? sg.name, cues: f(sg.cues) } : sg)) }));
  const updCue = (id: string, p: Partial<Cue>) =>
    edit((s) => ({ ...s, songs: s.songs.map((sg) => (sg.cues.some((c) => c.id === id) ? { ...sg, cues: sg.cues.map((c) => (c.id === id ? ({ ...c, ...p } as Cue) : c)) } : sg)) }));
  const addSong = () => { const id = uid(); edit((s) => ({ ...s, songs: [...s.songs, { id, name: tr("Sang {0}", s.songs.length + 1), cues: [] }] })); setSheet({ kind: "song", id }); };
  const delSong = (id: string, name: string) => { if (!confirm(tr("Slet sangen \"{0}\" og alle dens cues?", name))) return; edit((s) => ({ ...s, songs: s.songs.filter((x) => x.id !== id) })); setSheet(null); };
  const moveSongBy = (id: string, d: number) => edit((s) => {
    const i = s.songs.findIndex((x) => x.id === id); const j = i + d;
    if (i < 0 || j < 0 || j >= s.songs.length) return s;
    const a = [...s.songs]; [a[i], a[j]] = [a[j]!, a[i]!]; return { ...s, songs: a };
  });
  const addTarget = show.songs.find((s) => s.id === addTo) ?? show.songs[show.songs.length - 1];
  const addCue = (t: CueType) => {
    const c = newCue(t, show.cueDefaults);
    const songId = addTarget?.id ?? uid();
    edit((s) => (s.songs.some((x) => x.id === songId)
      ? { ...s, songs: s.songs.map((x) => (x.id === songId ? { ...x, cues: [...x.cues, c] } : x)) }
      : { ...s, songs: [...s.songs, { id: songId, name: tr("Sang 1"), cues: [c] }] }));
    setSheet(null);
    setEditId(c.id);
  };
  const moveCueBy = (songId: string, id: string, d: number) => updSong(songId, (cs) => {
    const i = cs.findIndex((c) => c.id === id); const j = i + d;
    if (i < 0 || j < 0 || j >= cs.length) return cs;
    const a = [...cs]; [a[i], a[j]] = [a[j]!, a[i]!]; return a;
  });
  const num = new Map<string, number>();
  show.songs.forEach((s) => s.cues.forEach((c) => num.set(c.id, num.size + 1)));
  const nonNeg = (v: string) => Math.max(0, Number(v) || 0);

  const editor = hit && (() => {
    const { c, s: song } = hit;
    const pos = song.cues.findIndex((x) => x.id === c.id);
    return (
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <span className="h-9 w-1.5 shrink-0 rounded" style={{ background: cueColor(show, c) }} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-black">{c.name || TYPE_LABEL[c.type]}</h2>
            <div className="truncate text-xs text-muted-foreground">#{c.number || num.get(c.id)} · {TYPE_LABEL[c.type]} · {song.name}</div>
          </div>
        </div>
        <label className={lbl} htmlFor="mb-name">{tr("Navn")}</label>
        <input id="mb-name" value={c.name} onChange={(e) => updCue(c.id, { name: e.target.value })} className={inp} />
        <label className={lbl} htmlFor="mb-stikord">{tr("Stikord (hvornår trykkes GO)")}</label>
        <input id="mb-stikord" value={c.stikord ?? ""} onChange={(e) => updCue(c.id, { stikord: e.target.value })} className={inp} />
        <label className={lbl} htmlFor="mb-notes">{tr("Noter")}</label>
        <textarea id="mb-notes" value={c.notes ?? ""} onChange={(e) => updCue(c.id, { notes: e.target.value })} rows={2} className="w-full rounded-lg border border-border bg-input p-3 text-base outline-hidden" />
        {c.type === "memo" ? <MonitorEditor cue={c} show={show} onChange={p => updCue(c.id, p)} /> : <MonitorNotes cue={c} onChange={p => updCue(c.id, p)} />}
        {c.type === "memo" && (<>
          <label className="text-xs font-bold text-muted-foreground">{tr("Memo-tekst")}</label>
          <textarea value={c.text} onChange={(e) => updCue(c.id, { text: e.target.value } as Partial<Cue>)} rows={3} className="w-full rounded-lg bg-input p-3 text-base outline-none" />
        </>)}
        {(c.type === "wait" || c.type === "fade" || c.type === "stop") && (<>
          <label className="text-xs font-bold text-muted-foreground">{tr("Varighed (s)")}</label>
          <NumericInput type="number" inputMode="decimal" step="0.1" value={c.duration} onChange={(e) => updCue(c.id, { duration: Math.max(0, Number(e.target.value) || 0) } as Partial<Cue>)} className={inp} />
        </>)}
        {c.type === "midi" && (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-muted-foreground">{tr("MIDI-beskeder")}</label>
            {c.messages.map((m, mi) => {
              const k = midiKindInfo(m.kind);
              const setMsgs = (msgs: MidiMsg[]) => updCue(c.id, { messages: msgs } as Partial<Cue>);
              const upd = (p: Partial<MidiMsg>) => setMsgs(c.messages.map((x) => (x.id === m.id ? { ...x, ...p } : x)));
              const num = (v: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
              return (
                <div key={m.id} className="flex flex-col gap-2 rounded-lg border border-border p-2">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    {tr("Besked")} {mi + 1}
                    <span className="flex gap-3">
                      <button disabled={!connected} onClick={() => testMidi(m)} className="text-go disabled:opacity-30">{tr("▶ Send test")}</button>
                      <button onClick={() => setMsgs(c.messages.filter((x) => x.id !== m.id))} className="text-destructive">{tr("Fjern")}</button>
                    </span>
                  </div>
                  {ports.length > 0 ? (
                    <select value={m.port} onChange={(e) => upd({ port: e.target.value })} className={inp}>
                      <option value="">{tr("Vælg port…")}</option>
                      {ports.map((p) => <option key={p} value={p}>{p}</option>)}
                      {m.port && !ports.includes(m.port) && <option value={m.port}>{m.port} {tr("(ikke tilsluttet)")}</option>}
                    </select>
                  ) : (
                    <input value={m.port} onChange={(e) => upd({ port: e.target.value })} placeholder={tr("Port-navn (forbind til pult for liste)")} className={inp} />
                  )}
                  <select value={m.kind} onChange={(e) => { const nk = midiKindInfo(e.target.value as MidiMsg["kind"]); upd({ kind: nk.kind, ...(nk.def1 != null ? { data1: nk.def1 } : {}) }); }} className={inp + " font-bold"}>
                    {MIDI_KINDS.map((x) => <option key={x.kind} value={x.kind}>{x.label}</option>)}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    {k.channel && <div><label className="text-xs text-muted-foreground">{tr("Kanal")}</label>
                      <NumericInput type="number" inputMode="numeric" min={1} max={16} value={m.channel} onChange={(e) => upd({ channel: Math.min(16, Math.max(1, Math.round(Number(e.target.value) || 1))) })} className={inp} /></div>}
                    {k.d1 && <div className={k.d1.max > 127 ? "col-span-2" : ""}><label className="text-xs text-muted-foreground">{k.d1.label}{k.d1.note ? ` · ${noteName(m.data1)}` : ""}</label>
                      <NumericInput type="number" inputMode="numeric" min={0} max={k.d1.max} value={m.data1} onChange={(e) => upd({ data1: num(e.target.value, k.d1!.max) })} className={inp} /></div>}
                    {k.d2 && <div><label className="text-xs text-muted-foreground">{k.d2.label}</label>
                      <NumericInput type="number" inputMode="numeric" min={0} max={k.d2.max} value={m.data2} onChange={(e) => upd({ data2: num(e.target.value, k.d2!.max) })} className={inp} /></div>}
                  </div>
                  <LfoEditor message={m} onChange={upd} />
                  {!k.channel && <div className="text-xs text-muted-foreground">{tr("Systembesked – ingen kanal eller værdier.")}</div>}
                </div>
              );
            })}
            <button onClick={() => updCue(c.id, { messages: [...c.messages, newMidiMsg()] } as Partial<Cue>)} className="h-11 rounded-lg bg-secondary font-bold">{tr("+ Tilføj MIDI-besked")}</button>
          </div>
        )}
        {c.type === "group" && (
          <div className="flex flex-col gap-2 rounded-lg border-2 p-2" style={{ borderColor: cueColor(show, c) }}>
            <label className="text-xs font-bold text-muted-foreground">{tr("Cues i gruppen (starter samtidig)")}</label>
            {c.children.map((k, ki) => {
              const setKids = (children: Cue[]) => updCue(c.id, { children } as Partial<Cue>);
              const updK = (p: Partial<Cue>) => setKids(c.children.map((x) => (x.id === k.id ? ({ ...x, ...p } as Cue) : x)));
              const mv = (d: number) => { const j = ki + d; if (j < 0 || j >= c.children.length) return; const a = [...c.children]; [a[ki], a[j]] = [a[j]!, a[ki]!]; setKids(a); };
              return (
                <div key={k.id} className="flex flex-col gap-1 rounded-lg border-l-4 bg-secondary p-2" style={{ borderLeftColor: cueColor(show, k) }}>
                  <div className="flex items-center gap-2">
                    <input value={k.name} onChange={(e) => updK({ name: e.target.value })} className={inp + " flex-1"} />
                    <button onClick={() => mv(-1)} className="h-11 w-9 rounded bg-background">▲</button>
                    <button onClick={() => mv(1)} className="h-11 w-9 rounded bg-background">▼</button>
                    <button onClick={() => setKids(c.children.filter((x) => x.id !== k.id))} className="h-11 w-9 rounded bg-destructive text-destructive-foreground">✕</button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {TYPE_LABEL[k.type]} {tr("· Pre-wait (s)")}
                    <NumericInput type="number" inputMode="decimal" step="0.1" value={k.preWait} onChange={(e) => updK({ preWait: Math.max(0, Number(e.target.value) || 0) })} className={inp + " w-24"} />
                  </div>
                  {k.type === "midi" && k.messages.map((m) => (
                    <div key={m.id} className="flex items-center gap-1 text-xs">
                      <span className="flex-1 truncate">{m.port || "?"} · {midiKindInfo(m.kind).label} {tr("ch")}{m.channel} {m.data1}</span>
                      <button disabled={!connected} onClick={() => testMidi(m)} className="text-go disabled:opacity-30">{tr("▶ Test")}</button>
                    </div>
                  ))}
                  {k.type === "memo" && <textarea value={k.text} onChange={(e) => updK({ text: e.target.value } as Partial<Cue>)} rows={2} className="w-full rounded-lg bg-input p-2 text-base outline-none" />}
                </div>
              );
            })}
            <div className="grid grid-cols-4 gap-1">
              {CHILD_TYPES.map((t) => (
                <button key={t} onClick={() => updCue(c.id, { children: [...c.children, newCue(t)] } as Partial<Cue>)} className="h-11 rounded-lg bg-secondary text-xs font-bold">+ {TYPE_LABEL[t]}</button>
              ))}
            </div>
            <div className="text-xs text-muted-foreground">{tr("Detaljer som MIDI-porte og lydfiler redigeres fuldt på PC'en.")}</div>
          </div>
        )}
        {c.type === "audio" && (<>
          <div className="rounded-lg border border-border bg-secondary p-2 text-sm text-muted-foreground">🎵 {c.fileName || tr("Ingen fil")} {tr("– lydfiler vælges på PC'en.")}</div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className={lbl} htmlFor="mb-vol">{tr("Volumen (dB)")}</label>
              <NumericInput id="mb-vol" type="number" inputMode="decimal" step="1" value={c.volume} onChange={(e) => updCue(c.id, { volume: Number(e.target.value) || 0 } as Partial<Cue>)} className={inp} /></div>
            <div><label className={lbl} htmlFor="mb-fi">{tr("Fade ind (s)")}</label>
              <NumericInput id="mb-fi" type="number" inputMode="decimal" step="0.1" value={c.fadeIn} onChange={(e) => updCue(c.id, { fadeIn: nonNeg(e.target.value) } as Partial<Cue>)} className={inp} /></div>
            <div><label className={lbl} htmlFor="mb-fo">{tr("Fade ud (s)")}</label>
              <NumericInput id="mb-fo" type="number" inputMode="decimal" step="0.1" value={c.fadeOut} onChange={(e) => updCue(c.id, { fadeOut: nonNeg(e.target.value) } as Partial<Cue>)} className={inp} /></div>
          </div>
          <label className="flex h-12 items-center gap-3 rounded-lg border border-border px-3 text-base"><input type="checkbox" className="h-5 w-5" checked={c.loop} onChange={(e) => updCue(c.id, { loop: e.target.checked } as Partial<Cue>)} />{tr("Gentag (loop)")}</label>
        </>)}
        <label className={lbl}>{tr("Næste cue")}</label>
        <div className="grid grid-cols-3 gap-1">
          {(Object.keys(FOLLOW) as Follow[]).map((f) => (
            <button key={f} onClick={() => updCue(c.id, { follow: f })} className={`h-11 rounded-lg text-xs font-bold ${c.follow === f ? "bg-standby text-background" : "bg-secondary"}`}>{FOLLOW[f]}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className={lbl} htmlFor="mb-pre">{tr("Pre-wait (s)")}</label>
            <NumericInput id="mb-pre" type="number" inputMode="decimal" step="0.1" value={c.preWait} onChange={(e) => updCue(c.id, { preWait: nonNeg(e.target.value) })} className={inp} /></div>
          <div><label className={lbl} htmlFor="mb-post">{tr("Post-wait (s)")}</label>
            <NumericInput id="mb-post" type="number" inputMode="decimal" step="0.1" value={c.postWait} onChange={(e) => updCue(c.id, { postWait: nonNeg(e.target.value) })} className={inp} /></div>
        </div>
        <label className={lbl} htmlFor="mb-color">{tr("Farve")}</label>
        <div className="flex items-center gap-2">
          <input id="mb-color" type="color" value={cueColor(show, c)} onChange={(e) => updCue(c.id, { color: e.target.value })} className="h-11 w-16 rounded bg-transparent" />
          {c.color && <button onClick={() => updSong(song.id, (cs) => cs.map((x) => { if (x.id !== c.id) return x; const { color: _c, ...rest } = x; return rest as Cue; }))} className="text-sm text-muted-foreground underline">{tr("Brug type-farve")}</button>}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-border pt-3">
          <button disabled={pos <= 0} onClick={() => moveCueBy(song.id, c.id, -1)} className="h-11 rounded-lg bg-secondary font-bold disabled:opacity-30">{tr("▲ Op")}</button>
          <button disabled={pos >= song.cues.length - 1} onClick={() => moveCueBy(song.id, c.id, 1)} className="h-11 rounded-lg bg-secondary font-bold disabled:opacity-30">{tr("▼ Ned")}</button>
          <button onClick={() => { if (confirm(tr("Slet \"{0}\"?", c.name))) { updSong(song.id, (cs) => cs.filter((x) => x.id !== c.id)); setEditId(null); } }} className="h-11 rounded-lg bg-destructive font-bold text-destructive-foreground">{tr("Slet")}</button>
        </div>
      </div>
    );
  })();

  const list = (
    <div className="flex flex-col gap-3 p-3">
      <div>
        <input value={show.name} onChange={(e) => edit((s) => ({ ...s, name: e.target.value }))} className={inp + " font-bold"} aria-label={tr("Show navn")} />
        <div className="mt-1 text-xs text-muted-foreground">
          {saved === "saving" ? tr("Gemmer…") : saved === "error" ? tr("⚠ Ikke gemt") : tr("✓ Gemt")} · {connected ? tr("sendes live til pulten") : tr("pulten opdateres næste gang den åbner showet")}
        </div>
      </div>
      {show.songs.map((song, si) => (
        <section key={song.id} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border bg-secondary px-3 py-2">
            <h2 className="min-w-0 flex-1 truncate text-sm font-black uppercase tracking-wide">{si + 1}. {song.name}</h2>
            <span className="shrink-0 text-xs text-muted-foreground">{song.cues.length} {tr("cues")}</span>
            <button onClick={() => setSheet({ kind: "song", id: song.id })} aria-label={tr("Rediger sangen {0}", song.name)} className="h-9 w-9 shrink-0 rounded-lg border border-border bg-background">✎</button>
          </div>
          {song.cues.length === 0 && <div className="px-3 py-4 text-sm text-muted-foreground">{tr("Ingen cues endnu.")}</div>}
          <ul className="divide-y divide-border">
            {song.cues.map((c) => (
              <li key={c.id}>
                <button onClick={() => setEditId(c.id)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left active:bg-secondary">
                  <span className="h-9 w-1.5 shrink-0 rounded" style={{ background: cueColor(show, c) }} />
                  <span className="w-7 shrink-0 text-right font-mono text-xs text-muted-foreground">{c.number || num.get(c.id)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{TYPE_LABEL[c.type]} · {FOLLOW[c.follow]}{c.notes ? " · 📝" : ""}</span>
                  </span>
                  <span aria-hidden className="shrink-0 text-xl text-muted-foreground">›</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {show.songs.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{tr("Showet er tomt. Tryk på “Tilføj cue” for at komme i gang.")}</p>}
      <button onClick={addSong} className="h-11 rounded-xl border border-dashed border-border text-sm font-bold text-muted-foreground">{tr("+ Tilføj sang")}</button>
    </div>
  );

  const sheetSong = sheet?.kind === "song" ? show.songs.find((s) => s.id === sheet.id) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">{editor || list}</div>
      <div className="flex items-center gap-2 border-t border-border bg-background p-2">
        {hit
          ? <button onClick={() => setEditId(null)} className="h-11 min-w-0 flex-1 rounded-lg bg-secondary text-base font-bold">{tr("‹ Alle cues")}</button>
          : <button onClick={() => setSheet({ kind: "add" })} className="h-11 min-w-0 flex-1 rounded-lg bg-go text-base font-black text-go-foreground">{tr("+ Tilføj cue")}</button>}
        {transport}
      </div>
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-background/80" onClick={() => setSheet(null)}>
          <div role="dialog" aria-label={sheet.kind === "add" ? tr("Tilføj cue") : tr("Rediger sang")} className="flex w-full flex-col gap-3 rounded-t-2xl border-t border-border bg-card p-4" onClick={(e) => e.stopPropagation()}>
            {sheet.kind === "add" ? (<>
              <div className="text-lg font-black">{tr("Tilføj cue")}</div>
              {show.songs.length > 1 && (<>
                <label className={lbl} htmlFor="mb-addto">{tr("I sangen")}</label>
                <select id="mb-addto" value={addTarget?.id ?? ""} onChange={(e) => setAddTo(e.target.value)} className={inp + " font-bold"}>
                  {show.songs.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {s.name}</option>)}
                </select>
              </>)}
              <div className="grid grid-cols-4 gap-2">
                {TYPES.map((t) => (
                  <button key={t} onClick={() => addCue(t)} className="flex h-16 flex-col items-center justify-center rounded-lg border border-border bg-secondary text-xs font-bold">
                    <span className="mb-1.5 h-1.5 w-6 rounded" style={{ background: show.typeColors[t] || DEFAULT_TYPE_COLORS[t] }} />
                    {TYPE_LABEL[t]}
                  </button>
                ))}
              </div>
            </>) : sheetSong ? (<>
              <div className="text-lg font-black">{tr("Rediger sang")}</div>
              <label className={lbl} htmlFor="mb-song">{tr("Navn")}</label>
              <input id="mb-song" value={sheetSong.name} onChange={(e) => updSong(sheetSong.id, (c) => c, e.target.value)} className={inp + " font-bold"} />
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => moveSongBy(sheetSong.id, -1)} className="h-11 rounded-lg bg-secondary font-bold">{tr("▲ Op")}</button>
                <button onClick={() => moveSongBy(sheetSong.id, 1)} className="h-11 rounded-lg bg-secondary font-bold">{tr("▼ Ned")}</button>
                <button onClick={() => delSong(sheetSong.id, sheetSong.name)} className="h-11 rounded-lg bg-destructive font-bold text-destructive-foreground">{tr("Slet")}</button>
              </div>
            </>) : null}
            <button onClick={() => setSheet(null)} className="h-11 rounded-lg border border-border font-bold">{sheet.kind === "add" ? tr("Annuller") : tr("Færdig")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
