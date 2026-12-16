import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/site/i18n";
import { isDesktop } from "@/lib/desktop";
import { adsIds, CONSENT_OPEN_EVENT, hasAds, readConsent, setConsent, shouldAsk } from "@/lib/site/ads";

/** Asks once whether ad measurement is OK; reopened from the footer's cookie link. */
export function ConsentBanner() {
  const t = useT();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(shouldAsk(readConsent(localStorage), adsIds(), isDesktop()));
    const show = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, show);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, show);
  }, []);
  if (!open) return null;
  const answer = (v: "granted" | "denied") => { setConsent(v); setOpen(false); };
  return (
    <div role="dialog" aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-card p-4 shadow-lg">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm text-foreground">
          May we use cookies from Google and Meta to measure whether our ads work? The site works the same if you say no.{" "}
          <Link to="/privatliv" className="underline">Read more</Link>
        </p>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <button onClick={() => answer("denied")} className="rounded border-2 border-border bg-secondary px-4 py-2 text-sm font-bold text-foreground">No thanks</button>
          <button onClick={() => answer("granted")} className="rounded border-2 border-border bg-secondary px-4 py-2 text-sm font-bold text-foreground">Yes, OK</button>
        </div>
      </div>
    </div>
  );
}

/** Footer link that lets the visitor change their answer; hidden when there is nothing to choose. */
export function CookieSettingsLink() {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(hasAds(adsIds()) && !isDesktop()); }, []);
  if (!show) return null;
  return <button onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>Cookie settings</button>;
}
