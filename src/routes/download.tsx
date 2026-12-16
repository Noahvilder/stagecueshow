import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell, meta } from "@/components/site/SiteShell";
import { useT } from "@/lib/site/i18n";
import { trackConversion } from "@/lib/site/ads";
import { getLatestRelease } from "@/lib/site/release.functions";
import { FALLBACK_RELEASE } from "@/lib/site/release";

export const Route = createFileRoute("/download")({
  head: () => meta("Download StageCueShow for Windows", "Get StageCueShow for Windows 10/11. System requirements, quick start guide and release notes.", "/download"),
  loader: () => getLatestRelease(),
  errorComponent: () => <SiteShell><p className="p-20">Download unavailable – try again.</p></SiteShell>,
  component: () => <SiteShell><Download /></SiteShell>,
});

function Download() {
  const t = useT();
  const latest = Route.useLoaderData() ?? null;
  const file = latest ?? FALLBACK_RELEASE;
  return (
    <section className="mx-auto max-w-4xl px-4 py-20">
      <h1 className="text-4xl font-black sm:text-5xl">Download StageCueShow</h1>
      <div className="mt-10 rounded-2xl border-2 border-go bg-card p-8">
        <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Windows 10/11 · 64-bit</div>
        <div className="mt-1 text-xs text-muted-foreground">🇩🇰 Crafted in Denmark for live performers worldwide</div>
        <div className="mt-1 text-2xl font-black">StageCueShow v{file.version}</div>
        <a href={file.url} download={file.name} onClick={() => trackConversion("download")} className="mt-6 hidden rounded-lg bg-go px-6 py-3 text-lg font-black text-go-foreground md:inline-block">⬇ Download for Windows</a>
        <div className="mt-6 md:hidden">
          <p className="text-sm text-muted-foreground">The console app runs on a Windows PC. On your phone you can join a stage monitor:</p>
          <Link to="/show" className="mt-3 inline-block rounded-lg bg-go px-6 py-3 font-black text-go-foreground">Open show</Link>
        </div>
        <p className="mt-4 hidden text-sm text-muted-foreground md:block">Want to try without installing? <Link to="/hub" className="underline">Open web console</Link></p>
      </div>
      <div className="mt-12 grid gap-8 sm:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold">System requirements</h2>
          <ul className="mt-3 space-y-1 text-muted-foreground">
            <li>Windows 10/11 (64-bit)</li><li>4 GB RAM (8 GB recommended)</li>
            <li>MIDI controller (optional)</li>
            <li>Wi-Fi for phones and stage monitors</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-bold">Quick start</h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Install and start free (or try Pro for 7 days)</li>
            <li>Press Space to fire your first cue — or click Learn and tap your MIDI controller</li>
            <li>Share the QR code with the band</li>
          </ol>
        </div>
      </div>
    </section>
  );
}
