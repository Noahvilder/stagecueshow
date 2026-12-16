import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { SiteShell, meta } from "@/components/site/SiteShell";
import { PRICES, useLang, useT } from "@/lib/site/i18n";
import { softwareLd } from "@/lib/site/landing";

const TITLE = "StageCueShow – Show control software for Windows";
const DESC = "Cue-based show control for Windows: an easy, powerful cue list, plug & play MIDI controllers, multi-output audio and free wireless stage monitors for the whole band.";

export const Route = createFileRoute("/")({
  head: () => ({ ...meta(TITLE, DESC, "/"), scripts: [softwareLd("en", DESC)] }),
  component: Landing,
});

type L = { en: string; da: string; de: string; fr?: string; es?: string; sv?: string; no?: string };

const ENGINE: { k: string; t: L; d: L }[] = [
  { k: "EASY", t: "Clear from day one", d: "Simple layout for beginners, advanced tools when you need them. Search every function and get help on every button." },
  { k: "MIDI", t: "Plug & play MIDI controllers", d: "Any USB-MIDI pedal, keyboard or pad. Click Learn, tap your hardware — done. No extra software needed." },
  { k: "OUT", t: "Built-in MIDI & audio routing", d: "Send notes, CC and program changes to synths, effects and lighting. Route every audio cue to its own output." },
];

const ARENA: { k: string; t: L; d: L }[] = [
  { k: "📱", t: "Free wireless stage monitors", d: "The band scans a QR code and gets lyrics, chords, tabs and personal notes. No login, no cost." },
  { k: "🔒", t: "Show lock & panic", d: "Lock editing during the show. One key fades everything out if something goes wrong." },
  { k: "📡", t: "Can run 100% offline on stage", d: "The desktop app runs locally. Phones connect over your own Wi-Fi — no internet required." },
];


const ALL_FEATURES: { g: L; items: L[] }[] = [
  { g: 'Playback', items: [
    'GO / Panic / Hard stop',
    'Audio, MIDI, fade, stop, memo & group cues',
    'Group cues with per-cue delay after GO',
    'Active list with live pre-wait countdown',
    'Click a cue to arm it for GO',
    'Auto-next / follow',
    'Show lock',
    'Cue numbers, manuscript ref & cue triggers',
    'Play time, since last GO or countdown — H:MM:SS or seconds',
    'Colour-coded cues & waveform',
  ] },
  { g: 'Audio & MIDI', items: [
    'Up to 32-channel output routing',
    'Pre-fade listen (PFL)',
    'MIDI notes, CC & program change out',
    'MIDI controller learn',
    'Live MIDI monitor',
    'Default settings for new cues, saved in the show',
    'Click track generator with tempo ramps & voice count-in',
  ] },
  { g: 'Band & stage', items: [
    'Free wireless stage monitors per role (bass, guitar, vocals…)',
    'Memo text stays on screen until the next memo',
    'Lyrics & chords (ChordPro) with live transpose',
    'Pro tabs for 4–8 string bass & guitar',
    'Monitors remember recent shows — 1-tap reconnect',
    'Personal monitor notes, auto-scroll & phone remote',
  ] },
  { g: 'Workflow', items: [
    'Free, grid or magnetic window snapping',
    'Search songs, cues, numbers & triggers (Ctrl+F)',
    'Reorder songs with one click',
    'Save as a file on your PC + autosave every 1–30 min',
    'Simple / advanced layout, columns & hover help',
    'Custom keyboard shortcuts & command search',
    'Setlist import & one show file with audio, video and light',
    'License codes for schools & organisations',
    'Dark & light theme · 7 languages in site and app',
  ] },
];

function AllFeatures() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <section id="funktioner" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
      <h2 className="text-3xl font-black">Everything in StageCueShow</h2>
      <div className="relative mt-8 rounded-2xl border border-border bg-card">
        <div className={"grid gap-8 overflow-hidden p-6 transition-[max-height] duration-500 sm:grid-cols-2 lg:grid-cols-4 " + (open ? "max-h-[2000px]" : "max-h-48")}>
          {ALL_FEATURES.map((f) => (
            <div key={f.g.en}>
              <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-widest text-go">{f.g}</h3>
              <ul className="space-y-1.5 text-sm">{f.items.map((i) => <li key={i.en}>✓ {i}</li>)}</ul>
            </div>
          ))}
        </div>
        {!open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 rounded-b-2xl bg-gradient-to-t from-card to-transparent" />}
      </div>
      <div className="mt-4 text-center">
        <button onClick={() => setOpen(!open)} className="rounded-lg border-2 border-border px-6 py-2 font-bold hover:border-go">
          {open ? "Show less ⌃" : "See all features ⌄"}
        </button>
      </div>
    </section>
  );
}

const BENEFITS = [ENGINE[0]!, ARENA[0]!, ARENA[2]!];

function Benefits() {
  const t = useT();
  return (
    <section className="border-y border-border bg-card/40">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-20 md:grid-cols-3">
        {BENEFITS.map((b) => (
          <div key={b.k} className="rounded-2xl border border-border bg-card p-6">
            <div className="font-mono text-sm font-black text-go">{b.k}</div>
            <h3 className="mt-3 text-xl font-black">{b.t}</h3>
            <p className="mt-2 text-muted-foreground">{b.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ConsoleMock() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
      <div className="flex h-8 items-center gap-4 border-b border-border px-4 font-mono text-[11px] text-muted-foreground"><span>File</span><span>Edit</span><span>Cues</span><span>Playback</span><span>Windows</span><span className="ml-auto">00:42:17</span></div>
      <div className="grid gap-3 p-4 sm:grid-cols-[1fr_180px]">
        <div className="space-y-1.5">
          {["1    Intro – walk-in", "2    Opener – click", "2.5  Verse light", "3    Chorus FX", "4    Outro fade"].map((r, j) => (
            <div key={r} className={`rounded px-3 py-2 font-mono text-xs sm:text-sm ${j === 1 ? "bg-go text-go-foreground" : "bg-muted text-muted-foreground"}`}>{r}</div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex min-h-24 flex-1 items-center justify-center rounded-xl bg-go text-4xl font-black text-go-foreground">GO</div>
          <div className="rounded-lg bg-muted p-2 text-center font-mono text-xs font-bold text-standby">⏱ GO: "…and the lights go down"</div>
        </div>
      </div>
    </div>
  );
}

const TABS: { l: L; render: () => ReactNode }[] = [
  { l: "Console", render: () => <ConsoleMock /> },
  { l: "Stage monitor", render: () => (
    <div className="mx-auto max-w-xs overflow-hidden rounded-[2rem] border-4 border-border bg-card p-5 font-mono shadow-2xl">
      <div className="text-xs text-muted-foreground">NOW · 2 Opener</div>
      <div className="mt-3 text-lg font-bold">[Em] Here we go [C] again</div>
      <pre className="mt-3 overflow-hidden text-xs text-muted-foreground">G|-----------|{"\n"}D|--2--2--4--|{"\n"}A|--2--2--2--|{"\n"}E|--0--0-----|</pre>
      <div className="mt-4 rounded bg-muted p-2 text-center text-sm font-bold text-standby">⏱ GO: Drums fill</div>
    </div>) },
  { l: "Click & tools", render: () => (
    <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6 text-center"><div className="text-5xl font-black">120</div><div className="text-sm text-muted-foreground">BPM · 4/4 · Moderato</div><div className="mt-4 flex justify-center gap-2">{[0,1,2,3].map((i) => <span key={i} className={`h-3 w-3 rounded-full ${i === 0 ? "bg-standby" : "bg-muted"}`} />)}</div></div>
      <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs"><div className="font-bold text-go">● Note On C3 · Pedal · 3 B</div><div className="mt-2 text-muted-foreground">CC 64 · Keys · 3 B</div><div className="text-muted-foreground">PC 12 · Helix · 2 B</div></div>
    </div>) },
];

function Tour() {
  const t = useT();
  const [i, setI] = useState(1);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h2 className="text-3xl font-black">Take a look</h2>
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((tab, j) => (
          <button key={tab.l.en} onClick={() => setI(j)} className={`rounded-full px-4 py-2 text-sm font-bold ${i === j ? "bg-foreground text-background" : "border border-border text-muted-foreground"}`}>{tab.l}</button>
        ))}
      </div>
      <div className="mt-8">{TABS[i]!.render()}</div>
    </section>
  );
}

const REDUNDANCY: { k: string; t: L; d: L; pro?: boolean }[] = [
  { k: "01", t: "No accidental double GO", d: "A short lock after each GO ignores nervous double presses. Esc fades out smoothly; press twice for an instant stop. Lock the show to stop edits mid-gig." },
  { k: "02", t: "Back in seconds after a crash", d: "StageCueShow remembers exactly where you were. If the PC crashes or loses power, restart and resume from the same cue with one click. Audio lives locally — no internet needed to play." },
  { k: "03", t: "Stage monitors that never go blank", d: "Phones keep the last known setlist, cue triggers and tabs if the Wi-Fi drops, show a clear 'waiting for signal' dot, and reconnect by themselves." },
  { k: "04", t: "Pre-flight check before the house opens", d: "One click walks the entire show: every audio file present, every fade and stop pointing at a cue that still exists, every MIDI and OSC cue complete. The playback engine is covered by automated tests that run 1,400+ cues back to back." },
  { k: "05", pro: true, t: "Hot-standby with two PCs (A/B)", d: "A backup PC follows the main console cue by cue. If the main PC dies, the backup takes over — and the band's stage monitors follow automatically." },
];

function Redundancy() {
  const t = useT();
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <p className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.3em] text-go">Redundancy</p>
      <h2 className="max-w-3xl text-3xl font-black sm:text-4xl">Built so the show goes on. Whatever happens.</h2>
      <p className="mt-4 max-w-2xl text-muted-foreground">A missing audio file, misclicks, crashes, Wi-Fi dropouts, a dead laptop — every layer has a backup.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {REDUNDANCY.map((r) => (
          <div key={r.k} className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2 font-mono text-sm font-black text-go">{r.k}{r.pro && <span className="rounded bg-go/15 px-2 py-0.5 text-xs">PRO</span>}</div>
            <h3 className="mt-3 text-xl font-black">{r.t}</h3>
            <p className="mt-2 text-muted-foreground">{r.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Landing() {
  return <SiteShell><LandingBody /></SiteShell>;
}

function LandingBody() {
  const t = useT();
  const { lang } = useLang();
  const rows: [L, string, string, string][] = [
    ['Runs on Windows', '✅', '❌ Mac only', '✅'],
    ['Modern & actively developed', '✅', '✅', '❌'],
    ['Free stage monitors per band member', '✅', '❌', '❌'],
    ['Lyrics, chords & 4–8 string tabs with transpose', '✅', '❌', '❌'],
    ['Phone remote', '✅', '➖ iOS app', '❌'],
    ['MIDI controller learn', '✅', '✅', '➖'],
    ['Group cues with delay per cue', '✅', '✅', '➖'],
    ['Built-in click track generator', '✅', '❌', '❌'],
    ['Search songs, cues & triggers', '✅', '✅', '➖'],
    ['Grid & magnetic window snapping', '✅', '❌', '❌'],
    ['Up to 32 audio outputs', '✅', '✅', '✅'],
    ['Autosave to file & crash recovery', '✅', '➖', '➖'],
    ['Pre-flight show check', '✅', '❌', '❌'],
    ['Two-PC hot-standby', '✅ Pro', '➖ 2 licenses', '❌'],
    ['7 languages', '✅', '❌', '❌'],
    ['Price', `Free / ${PRICES[lang].monthly}`, 'From $399 / licence · bundle $999 · Mac required', 'Free (donationware)'],
  ];
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <h1 className="max-w-4xl text-4xl font-black leading-tight sm:text-6xl">Professional show control for Windows. Built for the stage.</h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">Easy to learn, powerful when it matters. Audio, MIDI, setlists and stage monitors in one clear workspace — for theatre, touring bands, churches, events and schools.</p>
        <div className="mt-10 flex flex-wrap items-start gap-3">
          <div>
            <Link to="/demo" className="inline-block rounded-lg border-2 border-border px-6 py-3 text-lg font-bold hover:bg-secondary">⚡ Try it in the browser</Link>
            <p className="mt-1 text-xs text-muted-foreground">Interactive sandbox – no install</p>
          </div>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <li>✓ Can run 100% offline</li>
          <li>✓ {"Audio & data stay on your PC"}</li>
          <li>✓ Wireless phone monitors via QR code</li>
          <li>✓ Pre-flight show check</li>
        </ul>
      </section>

      <Benefits />
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h2 className="text-3xl font-black">Is it hard to learn?</h2>
            <p className="mt-3 text-muted-foreground">Start with Simple for guided cue creation. Classic and Advanced give you more controls when you need them — without rebuilding your show.</p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                "Add your audio",
                "Arrange your cues",
                "Press GO to rehearse",
              ].map((step, i) => <li key={step.en} className="border-t border-border pt-3"><span className="block font-mono text-sm font-bold text-go">0{i + 1}</span><span className="mt-1 block font-semibold">{step}</span></li>)}
            </ol>
            <Link to="/demo" className="mt-6 inline-block rounded-lg border border-border px-4 py-2 font-bold hover:bg-secondary">Explore the demo — no account needed</Link>
          </div>
          <aside className="min-w-0 border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <h3 className="text-xl font-bold">When is it not the right fit?</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">If your venue needs a native macOS app or relies on an existing QLab workflow, StageCueShow is not a drop-in replacement. Our desktop app is for Windows; the browser demo lets you explore before deciding.</p>
          </aside>
        </div>
      </section>
      <Tour />
      <Redundancy />

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-black">Why StageCueShow?</h2>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead className="text-sm uppercase tracking-wider text-muted-foreground"><tr><th className="py-2"></th><th>StageCueShow</th><th>QLab</th><th>Multiplay</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r[0].en}><td className="py-3 font-semibold">{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <AllFeatures />

      <section className="mx-auto max-w-6xl px-4 pb-24">
        <div className="rounded-2xl border-2 border-go p-10 text-center">
          <h2 className="text-3xl font-black">Ready for your next show?</h2>
          <p className="mt-3 text-muted-foreground">Start free. Try every Pro feature for 7 days. Stage monitors are always free.</p>
          <Link to="/priser" className="mt-6 inline-block rounded-lg bg-go px-6 py-3 font-black text-go-foreground">See pricing</Link>
        </div>
      </section>
    </>
  );
}
