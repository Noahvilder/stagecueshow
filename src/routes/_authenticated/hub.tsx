import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { emptyShow, parseShow } from "@/lib/show/logic";
import { isValidCode, normCode } from "@/lib/show/remote";
import { isDesktop, isOffline } from "@/lib/desktop";
import { autoHubMode } from "@/lib/show/mobile";
import { listShows, createShow, deleteShow, pushShow, filterShows, type ShowRow, type ShowFilter } from "@/lib/show/localShows";
import { Button } from "@/components/ui/button";
import { Cloud, CloudUpload, HardDrive, LoaderCircle, RefreshCw } from "lucide-react";
import { usePlan } from "@/lib/show/usePlan";
import { hasPro } from "@/lib/show/plan";
import { readHist, forgetShow, type Hist } from "@/lib/show/showHistory";
import { createDemoShow } from "@/lib/show/demo";
import { putAudio } from "@/lib/show/audioStore";
import { useAppLang, useTrApp } from "@/lib/show/appI18n";

export const Route = createFileRoute("/_authenticated/hub")({
  head: () => ({
    meta: [
      { title: "Vælg mode og show – StageCueShow" },
      { name: "description", content: "Vælg PC- eller mobil-mode og åbn et af dine shows." },
      { property: "og:title", content: "Vælg mode og show – StageCueShow" },
      { property: "og:description", content: "Dine StageCueShow shows." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Hub,
});

type Row = ShowRow;
const MODE_KEY = "stagecue.mode";

function Hub() {
  const tr = useTrApp();
  const nav = useNavigate();
  const [mode, setMode] = useState<"pc" | "mobile" | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<ShowFilter>("all");
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const plan = usePlan();
  const visibleRows = rows === null ? null : filterShows(rows, filter);
  const [email, setEmail] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [join, setJoin] = useState("");
  const joinCode = normCode(join);
  const joinOk = isValidCode(joinCode);

  const [shared, setShared] = useState<{ id: string; name: string; remote_code: string | null }[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  useEffect(() => setHist(readHist()), []);
  const [inviteFor, setInviteFor] = useState<string | null>(null);
  const load = async () => {
    setRows(await listShows());
    if (isOffline()) return;
    const sh = await supabase.rpc("shared_shows");
    setShared(sh.data ?? []);
  };
  useEffect(() => {
    const m = localStorage.getItem(MODE_KEY);
    if (m === "pc" || m === "mobile") setMode(m);
    else setMode(autoHubMode(isDesktop(), window.matchMedia("(max-width: 700px)").matches));
    if (!isOffline()) supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
    load();
  }, []);

  const pick = (m: "pc" | "mobile") => { setMode(m); localStorage.setItem(MODE_KEY, m); };
  const open = (id: string) => nav({ to: mode === "mobile" ? "/mobile/$showId" : "/pc/$showId", params: { showId: id } });

  const create = async (show = emptyShow()) => {
    try { open(await createShow(show.name, show)); } catch (e) { alert((e as Error).message); }
  };
  const appLang = useAppLang();
  const [demoBusy, setDemoBusy] = useState(false);
  const createDemo = async () => {
    setDemoBusy(true);
    try { await create(await createDemoShow(putAudio, appLang)); } catch (e) { alert((e as Error).message); } finally { setDemoBusy(false); }
  };
  const del = async (r: Row) => {
    if (!confirm(tr("Slet \"{0}\"?", r.name))) return;
    await deleteShow(r.id);
    load();
  };
  const signOut = async () => { await supabase.auth.signOut(); nav({ to: "/auth", replace: true }); };
  const upload = async (r: Row) => {
    if (plan.loading || uploading) return;
    if (!hasPro(plan.tier)) { setMessage({ error: true, text: tr("Gem til sky er en Pro-funktion. Se Pro under Konto.") }); return; }
    if (!confirm(r.cloud ? tr("Opdatér \"{0}\" i skyen med ændringerne fra denne enhed?", r.name) : tr("Gem \"{0}\" i skyen? Lyd- og videofiler bliver på denne enhed. Automatisk sky-backup ændres ikke.", r.name))) return;
    setUploading(r.id); setMessage(null);
    try {
      await pushShow(r.id);
      await load();
      setMessage({ error: false, text: tr("\"{0}\" er gemt i skyen.", r.name) });
    } catch (e) {
      setMessage({ error: true, text: e instanceof Error ? e.message : tr("Showet kunne ikke gemmes i skyen. Prøv igen.") });
    } finally { setUploading(null); }
  };

  return (
    <div className="min-h-screen bg-background p-4 text-foreground sm:p-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <h1 className="sr-only">{tr("StageCueShow – vælg mode og show")}</h1>
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3"><button onClick={() => nav({ to: "/show" })} className="web-only rounded bg-secondary px-3 py-1.5 text-sm font-semibold">{tr("← Tilbage")}</button><span className="font-mono text-lg font-black tracking-widest text-go">STAGECUESHOW</span></div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            {isOffline() ? <span className="rounded bg-standby/20 px-2 py-0.5 text-xs font-bold text-standby">{tr("Offline")}</span> : <span className="hidden truncate sm:inline">{email}</span>}
            <button onClick={() => nav({ to: "/konto" })} className="rounded bg-secondary px-3 py-1.5 font-semibold text-foreground">{tr("Konto")}</button>{!isOffline() && <>
            <button onClick={signOut} className="rounded bg-secondary px-3 py-1.5 font-semibold text-foreground">{tr("Log ud")}</button></>}
          </div>
        </header>

        <section>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("1 · Vælg mode")}</h2>
          <div className="grid grid-cols-2 gap-3">
            {([["pc", "🖥️", "PC / Pult", "Fuldt system: lyd, MIDI, pedal, vinduer"], ["mobile", "📱", "Mobil", "Rediger showet og styr det fra salen"]] as const).map(([k, ic, t, d]) => (
              <button key={k} onClick={() => pick(k)} className={`rounded-xl border-2 p-4 text-left transition ${mode === k ? "border-go bg-card" : "border-border bg-card/50 opacity-70"}`}>
                <div className="text-3xl">{ic}</div>
                <div className="mt-1 text-lg font-black">{tr(t)}</div>
                <div className="text-xs text-muted-foreground">{tr(d)}</div>
              </button>
            ))}
          </div>
        </section>

        {shared.length > 0 && (
          <section>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Shows du er inviteret til")}</h2>
            <div className="flex flex-col gap-2">
              {shared.map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-lg bg-card p-3">
                  <div className="min-w-0 flex-1 truncate text-lg font-bold">{s.name}</div>
                  {s.remote_code && isValidCode(s.remote_code)
                    ? <button onClick={() => nav({ to: "/view", search: { code: s.remote_code! } })} className="rounded-lg bg-go px-4 py-2 font-bold text-go-foreground">{tr("🎤 Åbn monitor")}</button>
                    : <span className="text-xs text-muted-foreground">{tr("Pulten er ikke tændt endnu")}</span>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Forbind til et andet show")}</h2>
          <input value={join} onChange={(e) => setJoin(e.target.value)} placeholder={tr("Pultens kode")} autoCapitalize="characters" className="w-full rounded-lg border border-border bg-background px-3 py-3 font-mono text-lg tracking-widest" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button disabled={!joinOk} onClick={() => nav({ to: "/view", search: { code: joinCode } })} className="rounded-lg bg-go px-3 py-3 font-bold text-go-foreground disabled:opacity-40">{tr("🎤 Som musiker")}</button>
            <button disabled={!joinOk} onClick={() => nav({ to: "/remote", search: { code: joinCode } })} className="rounded-lg bg-secondary px-3 py-3 font-bold disabled:opacity-40">{tr("📱 Fjernbetjening")}</button>
          </div>
          {hist.length > 0 && <div className="mt-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Seneste tilsluttede shows")}</h3>
            <div className="flex flex-col gap-2">
              {hist.map((h) => <div key={h.code} className="flex flex-wrap items-center gap-2 rounded-lg bg-background p-2">
                <div className="min-w-0 flex-1"><div className="truncate font-bold">{h.name}</div><div className="font-mono text-xs text-muted-foreground">{h.code} · {new Date(h.at).toLocaleString("da-DK")}</div></div>
                <button onClick={() => nav({ to: "/view", search: { code: h.code, ...(h.monitor ? { monitor: h.monitor } : {}) } })} className="rounded-lg bg-go px-3 py-2 text-sm font-bold text-go-foreground">{tr("🎤 Monitor")}</button>
                <button onClick={() => nav({ to: "/remote", search: { code: h.code } })} className="rounded-lg bg-secondary px-3 py-2 text-sm font-bold">{tr("📱 Fjern")}</button>
                <button aria-label={tr("Fjern {0}", h.name)} onClick={() => setHist(forgetShow(h.code))} className="rounded px-2 py-2 text-muted-foreground hover:text-destructive">✕</button>
              </div>)}
            </div>
          </div>}
          <p className="mt-2 text-xs text-muted-foreground">{tr("Fjernbetjening virker kun hvis du er logget ind som showets ejer.")}</p>
        </section>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("2 · Vælg show")}</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void createDemo()} disabled={demoBusy} className="rounded bg-secondary px-3 py-1.5 text-sm font-semibold disabled:opacity-50">{tr("🎬 Demo-show")}</button>
              <button onClick={() => fileRef.current?.click()} className="rounded bg-secondary px-3 py-1.5 text-sm font-semibold">{tr("Importér JSON")}</button>
              <button onClick={() => create()} className="rounded bg-go px-3 py-1.5 text-sm font-bold text-go-foreground">{tr("+ Nyt show")}</button>
            </div>
            <input ref={fileRef} type="file" accept=".json" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              try { await create(parseShow(await f.text())); } catch (err) { alert(tr("Ugyldig fil: ") + (err as Error).message); }
            }} />
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-border pb-3">
            <div role="group" aria-label={tr("Vis shows")} className="flex flex-wrap gap-1">
              {([["all", "Alle shows"], ["cloud", "I skyen"], ["local", "På enheden"]] as const).map(([value, label]) => (
                <Button key={value} size="sm" variant={filter === value ? "secondary" : "ghost"} aria-pressed={filter === value} onClick={() => setFilter(value)}>{tr(label)}</Button>
              ))}
            </div>
            <Button variant="ghost" size="icon" title={tr("Opdatér sky-status")} aria-label={tr("Opdatér sky-status")} onClick={() => void load()}><RefreshCw /></Button>
          </div>
          {rows?.some((r) => r.cloud === null) && <p role="status" className="mb-3 text-sm text-muted-foreground">{tr("Sky-status kunne ikke kontrolleres. De lokale shows vises stadig.")}</p>}
          {message && <p role={message.error ? "alert" : "status"} className={`mb-3 text-sm ${message.error ? "text-destructive" : "text-go"}`}>{message.text}</p>}
          <div className="flex flex-col gap-2">
            {rows === null && <div className="text-muted-foreground">{tr("Henter…")}</div>}
            {rows?.length === 0 && <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
              <div>{tr("Ingen shows endnu. Prøv et færdigt demo-show med lyd og lys, eller opret dit eget.")}</div>
              <button onClick={() => void createDemo()} disabled={demoBusy} className="rounded-lg bg-go px-5 py-3 text-lg font-bold text-go-foreground disabled:opacity-50">{demoBusy ? tr("Bygger demo-show…") : tr("🎬 Prøv et demo-show")}</button>
            </div>}
            {rows && rows.length > 0 && visibleRows?.length === 0 && <p className="py-4 text-sm text-muted-foreground">{tr("Ingen shows i denne visning.")}</p>}
            {visibleRows?.map((r) => (
              <div key={r.id} className="flex flex-col gap-2 rounded-lg bg-card p-2">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => open(r.id)} className="min-w-0 flex-1 p-2 text-left">
                  <div className="truncate text-lg font-bold">{r.name}</div>
                  <div className="text-xs text-muted-foreground">{tr("Ændret")} {new Date(r.updated_at).toLocaleString("da-DK")}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {r.cloud === true && <span className="inline-flex items-center gap-1 text-go"><Cloud className="size-3.5" />{tr("I skyen")}</span>}
                    {r.local && <span className="inline-flex items-center gap-1 text-muted-foreground"><HardDrive className="size-3.5" />{r.cloud === false ? tr("Kun denne enhed") : tr("Lokal kopi")}</span>}
                    {r.localNewer && <span className="text-standby">{tr("Nyere ændringer kun lokalt")}</span>}
                    {r.cloud === null && <span className="text-muted-foreground">{tr("Sky-status ukendt")}</span>}
                  </div>
                </button>
                {r.local && (r.cloud === false || r.localNewer) && !isOffline() && <Button variant="outline" size="sm" disabled={plan.loading || uploading !== null} onClick={() => void upload(r)}>{uploading === r.id ? <LoaderCircle className="animate-spin" /> : <CloudUpload />}{r.cloud ? tr("Opdatér i skyen") : tr("Gem til sky")}</Button>}
                {!isOffline() && <button onClick={() => setInviteFor(inviteFor === r.id ? null : r.id)} className="rounded px-3 py-2 text-sm font-semibold">{tr("👥 Invitér")}</button>}
                <button onClick={() => del(r)} className="rounded px-3 py-2 text-sm text-destructive">{tr("Slet")}</button>
                <button onClick={() => open(r.id)} className="rounded-lg bg-go px-4 py-2 font-bold text-go-foreground">{tr("Åbn")}</button>
              </div>
              {inviteFor === r.id && <Invites showId={r.id} />}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Invites({ showId }: { showId: string }) {
  const tr = useTrApp();
  const [list, setList] = useState<{ id: string; email: string }[]>([]);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const load = async () => {
    const { data } = await supabase.from("show_invites").select("id,email").eq("show_id", showId).order("created_at");
    setList(data ?? []);
  };
  useEffect(() => { load(); }, [showId]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    const v = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return setMsg(tr("Skriv en gyldig email."));
    const { error } = await supabase.from("show_invites").insert({ show_id: showId, email: v });
    if (error) return setMsg(error.code === "23505" ? tr("Den email er allerede inviteret.") : error.message);
    setEmail(""); load();
  };
  const remove = async (id: string) => { await supabase.from("show_invites").delete().eq("id", id); load(); };
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="mb-2 text-xs text-muted-foreground">{tr("Musikere logger ind med deres egen gratis konto og ser så showet under \"Shows du er inviteret til\". De kan kun se scenemonitoren – ikke ændre showet.")}</p>
      <form onSubmit={add} className="flex gap-2">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="musiker@email.dk" className="min-w-0 flex-1 rounded-lg border border-border bg-input px-3 py-2" />
        <button className="rounded-lg bg-go px-3 py-2 font-bold text-go-foreground">{tr("Invitér")}</button>
      </form>
      {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}
      <ul className="mt-2 flex flex-col gap-1">
        {list.map((i) => <li key={i.id} className="flex items-center justify-between text-sm"><span className="truncate">{i.email}</span><button onClick={() => remove(i.id)} className="text-destructive">{tr("Fjern")}</button></li>)}
        {list.length === 0 && <li className="text-sm text-muted-foreground">{tr("Ingen inviteret endnu.")}</li>}
      </ul>
    </div>
  );
}
