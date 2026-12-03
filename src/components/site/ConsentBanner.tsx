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
    <div role="dialog" aria-label={t({ en: "Cookies", da: "Cookies" })} className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-card p-4 shadow-lg">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm text-foreground">
          {t({
            en: "May we use cookies from Google and Meta to measure whether our ads work? The site works the same if you say no.",
            da: "Må vi bruge cookies fra Google og Meta til at måle, om vores annoncer virker? Siden fungerer på samme måde, hvis du siger nej.",
            de: "Dürfen wir Cookies von Google und Meta nutzen, um zu messen, ob unsere Anzeigen wirken? Die Seite funktioniert auch ohne Zustimmung.",
            fr: "Pouvons-nous utiliser des cookies de Google et Meta pour mesurer l'efficacité de nos publicités ? Le site fonctionne de la même façon si vous refusez.",
            es: "¿Podemos usar cookies de Google y Meta para medir si nuestros anuncios funcionan? El sitio funciona igual si dices que no.",
            sv: "Får vi använda cookies från Google och Meta för att mäta om våra annonser fungerar? Sidan fungerar likadant om du säger nej.",
            no: "Kan vi bruke informasjonskapsler fra Google og Meta for å måle om annonsene våre virker? Siden fungerer likt om du sier nei.",
          })}{" "}
          <Link to="/privatliv" className="underline">{t({ en: "Read more", da: "Læs mere", de: "Mehr erfahren", fr: "En savoir plus", es: "Leer más", sv: "Läs mer", no: "Les mer" })}</Link>
        </p>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <button onClick={() => answer("denied")} className="rounded border-2 border-border bg-secondary px-4 py-2 text-sm font-bold text-foreground">{t({ en: "No thanks", da: "Nej tak", de: "Nein danke", fr: "Non merci", es: "No, gracias", sv: "Nej tack", no: "Nei takk" })}</button>
          <button onClick={() => answer("granted")} className="rounded border-2 border-border bg-secondary px-4 py-2 text-sm font-bold text-foreground">{t({ en: "Yes, OK", da: "Ja, okay", de: "Ja, okay", fr: "Oui, d'accord", es: "Sí, vale", sv: "Ja, okej", no: "Ja, greit" })}</button>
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
  return <button onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>{t({ en: "Cookie settings", da: "Cookie-indstillinger", de: "Cookie-Einstellungen", fr: "Paramètres des cookies", es: "Ajustes de cookies", sv: "Cookie-inställningar", no: "Innstillinger for informasjonskapsler" })}</button>;
}
