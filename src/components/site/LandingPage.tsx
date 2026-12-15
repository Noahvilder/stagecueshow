import { Link } from "@tanstack/react-router";
import { PRICES, type Lang } from "@/lib/site/i18n";
import { LANDING, LANDING_UI, TOPICS, type Topic } from "@/lib/site/landing";

/** One search landing page, always shown in the language its address belongs to. */
export function LandingPage({ topic, lang }: { topic: Topic; lang: Lang }) {
  const page = LANDING[topic][lang];
  const ui = LANDING_UI[lang];
  const price = ui.price.replace("{p}", PRICES[lang].monthly);
  return (
    <article lang={lang === "no" ? "nb" : lang} className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      <h1 className="text-4xl font-black leading-tight sm:text-5xl">{page.h1}</h1>
      <p className="mt-6 text-lg text-muted-foreground">{page.intro}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/download" className="rounded-lg bg-go px-6 py-3 font-black text-go-foreground">{ui.download}</Link>
        <Link to="/demo" className="rounded-lg border-2 border-border px-6 py-3 font-bold hover:bg-secondary">⚡ {ui.demo}</Link>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2">
        {page.points.map(([head, text]) => (
          <section key={head} className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-black">{head}</h2>
            <p className="mt-2 text-muted-foreground">{text}</p>
          </section>
        ))}
      </div>

      {page.rows && (
        <>
          <h2 className="mt-14 text-2xl font-bold">{ui.compare}</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted"><tr><th className="p-3"></th><th className="p-3">StageCueShow</th><th className="p-3">QLab</th></tr></thead>
              <tbody>
                {page.rows.map(([label, ours, theirs]) => (
                  <tr key={label} className="border-t border-border">
                    <td className="p-3 font-medium">{label}</td>
                    <td className="p-3">{ours === "{price}" ? price : ours}</td>
                    <td className="p-3 text-muted-foreground">{theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2 className="mt-14 text-2xl font-bold">{ui.who}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-muted-foreground">
        {page.who.map((w) => <li key={w}>{w}</li>)}
      </ul>

      <div className="mt-12 flex flex-wrap items-center gap-3">
        <Link to="/download" className="rounded-lg bg-go px-6 py-3 font-black text-go-foreground">{ui.download}</Link>
        <Link to="/priser" className="rounded-lg border border-border px-6 py-3 font-bold">{ui.pricing}</Link>
        <span className="text-sm text-muted-foreground">{price}</span>
      </div>

      <nav aria-label={ui.more} className="mt-14 border-t border-border pt-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{ui.more}</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {TOPICS.filter((k) => k !== topic).map((k) => (
            <li key={k}><Link to="/$slug" params={{ slug: LANDING[k][lang].slug }} className="font-semibold underline">{LANDING[k][lang].label}</Link></li>
          ))}
        </ul>
      </nav>

      {topic === "qlab" && <p className="mt-12 text-xs text-muted-foreground">{ui.notice}</p>}
    </article>
  );
}
