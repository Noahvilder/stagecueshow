import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ShowControl } from "@/components/show/ShowControl";
import { meta } from "@/components/site/SiteShell";
import { LangProvider, useLang, useT } from "@/lib/site/i18n";
import { trackConversion } from "@/lib/site/ads";
import { GUEST_SHOW_ID, prepareGuestShow } from "@/lib/show/guestShow";

export const Route = createFileRoute("/demo")({
  head: () => meta("Try StageCueShow – Interactive demo", "Try the StageCueShow console with a ready-made demo show, audio and lighting cues. No account or installation needed.", "/demo"),
  component: () => <LangProvider><DemoPage /></LangProvider>,
});
function DemoPage() {
  const { lang } = useLang();
  const t = useT();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const chosen = localStorage.getItem("stagecue.lang") || navigator.language.split("-")[0] || lang;
    prepareGuestShow(chosen).then(() => { if (!cancelled) { setReady(true); trackConversion("demo"); } }, () => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);
  if (ready) return <ShowControl showId={GUEST_SHOW_ID} guest />;
  return <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-foreground">
    <h1 className="text-2xl font-bold">StageCueShow</h1>
    <p role="status">{failed ? t({ en: "The demo could not be opened. Allow browser storage and try again.", da: "Demoen kunne ikke åbnes. Tillad lagring i browseren, og prøv igen." }) : t({ en: "Opening demo…", da: "Åbner demo…" })}</p>
    {failed && <Button onClick={() => window.location.reload()}>{t({ en: "Try again", da: "Prøv igen" })}</Button>}
    <Button variant="ghost" asChild><Link to="/">{t({ en: "Back to home", da: "Tilbage til forsiden" })}</Link></Button>
  </main>;
}