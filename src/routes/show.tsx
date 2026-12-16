import { createFileRoute, Link } from "@tanstack/react-router";
import { meta } from "@/components/site/SiteShell";
import { LangProvider, useT } from "@/lib/site/i18n";

export const Route = createFileRoute("/show")({
  head: () => meta("Open show – StageCueShow", "Choose your role: console for technicians or stage monitor for musicians and singers.", "/show"),
  component: () => <LangProvider><ShowPicker /></LangProvider>,
});

function ShowPicker() {
  const t = useT();
  const card = "flex flex-col gap-2 rounded-2xl border-2 border-border bg-card p-6 text-left transition hover:border-go";
  return (
    <div className="min-h-screen bg-background p-4 text-foreground sm:p-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-8">
        <Link to="/" className="web-only self-start rounded bg-secondary px-3 py-1.5 text-sm font-semibold">← Back to home</Link>
        <Link to="/konto" className="self-end -mt-6 rounded bg-secondary px-3 py-1.5 text-sm font-semibold">Account</Link>
        <div>
          <div className="font-mono text-xs font-bold uppercase tracking-[0.4em] text-go">StageCueShow</div>
          <h1 className="mt-2 text-4xl font-black">Open a show – choose your role</h1>
          <p className="mt-2 text-muted-foreground">What is your role today?</p>
        </div>
        <Link to="/hub" className={card}>
          <span className="text-3xl">🎛️</span>
          <span className="text-2xl font-black">Console / Technician</span>
          <span className="text-muted-foreground">For technicians who run the show, test cues or build shows.</span>
          <span className="text-xs font-bold uppercase tracking-wider text-standby">Requires show admin login</span>
        </Link>
        <Link to="/view" search={{}} className={card}>
          <span className="text-3xl">🎸</span>
          <span className="text-2xl font-black">Monitor / Musician</span>
          <span className="text-muted-foreground">For you who play or sing on stage – then pick your stage role.</span>
          <span className="text-xs font-bold uppercase tracking-wider text-standby">Requires your own free login</span>
        </Link>
      </div>
    </div>
  );
}
