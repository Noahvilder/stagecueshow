import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell, meta } from "@/components/site/SiteShell";
import { CURRENCIES, CURRENCY_NAMES, PRICES, useCurrency } from "@/lib/site/i18n";
import { yearlySavingPercent } from "@/lib/site/pricing";

export const Route = createFileRoute("/pricing")({
  head: () => meta("Pricing – StageCueShow Free & Pro", "Start free, try Pro for 7 days. Pro monthly, yearly or lifetime on up to 3 console computers. Band stage monitors are always free.", "/pricing"),
  component: () => <SiteShell><Priser /></SiteShell>,
});

function Priser() {
  const [cur, setCur] = useCurrency();
  const pr = PRICES[cur];
  const free = [
    "GO button & scene HUD",
    "Stereo audio, fade, stop & memo cues",
    "Up to 2 stage monitors",
    "No time limit",
  ];
  const pro = [
    "Two-PC hot-standby (A/B redundancy)",
    "Multi-target MIDI out",
    "Multi-channel audio routing",
    "Group cues, waveform & trim",
    "Unlimited monitors & instrument tabs",
    "Show lock · up to 3 console computers",
  ];
  const plans = [
    { id: "monthly", n: "Monthly", p: pr.monthly, per: "per month" },
    { id: "yearly", n: "Yearly", p: pr.yearly, per: "per year", featured: true },
    { id: "lifetime", n: "Lifetime", p: pr.lifetime, per: "one-time" },
  ];
  return (
    <section className="mx-auto max-w-5xl px-4 py-20">
      <h1 className="text-4xl font-black sm:text-5xl">StageCueShow pricing: Free and Pro plans</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">Every Pro feature free for 7 days. Musicians and crew always use stage monitors for free — no login.</p>

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-border bg-card p-6">
          <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Free</div>
          <div className="mt-2 text-4xl font-black">0</div>
          <ul className="mt-4 space-y-1 text-sm">{free.map((f) => <li key={f}>✓ {f}</li>)}</ul>
        </div>
        <div className="rounded-2xl border-2 border-go bg-card p-6">
          <div className="text-sm font-bold uppercase tracking-wider text-go">Pro</div>
          <div className="mt-2 text-sm text-muted-foreground">Everything in Free, plus:</div>
          <ul className="mt-4 space-y-1 text-sm">{pro.map((f) => <li key={f}>✓ {f}</li>)}</ul>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-muted-foreground">Currency</span>
        {CURRENCIES.map((c) => (
          <button key={c} type="button" onClick={() => setCur(c)} aria-pressed={cur === c}
            className={`rounded px-3 py-1.5 font-semibold ${cur === c ? "bg-go text-go-foreground" : "border border-border text-muted-foreground hover:text-foreground"}`}>{CURRENCY_NAMES[c]}</button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className={`flex flex-col rounded-2xl border-2 bg-card p-6 ${p.featured ? "border-go" : "border-border"}`}>
            {p.featured && <span className="mb-2 self-start rounded bg-go px-2 py-0.5 text-xs font-bold text-go-foreground">Most popular</span>}
            <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Pro · {p.n}</div>
            <div className="mt-2 text-4xl font-black">{p.p}</div>
            <div className="text-sm text-muted-foreground">{p.per}</div>
            {p.featured && <p className="mt-3 text-sm font-semibold text-go">Save {yearlySavingPercent(cur)}% compared with 12 monthly payments</p>}
            <Link to="/konto" className="mt-6 rounded-lg bg-go px-4 py-3 text-center font-bold text-go-foreground">Buy</Link>
            <div className="mt-3 space-y-1 text-xs text-muted-foreground">
              <p>✓ 14-day refund window</p>
              <p>✓ Try Pro free for 7 days before buying</p>
              <Link to="/terms" className="inline-block underline">Terms · trial once per person and device</Link>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Comparing with QLab? QLab offers a free version and separate paid Audio, Video and Lighting licenses for Mac. StageCueShow offers Free and Pro for Windows. Compare the features you need, not just the price. <a href="https://qlab.app/shop/" target="_blank" rel="noreferrer" className="font-semibold underline">QLab's current pricing</a></p>
      <p className="mt-8 text-sm text-muted-foreground">Have a test or education key? Enter it in the app. <Link to="/support" className="underline">Questions?</Link></p>
    </section>
  );
}
