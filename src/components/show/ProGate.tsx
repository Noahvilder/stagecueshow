import { PRO_LABEL, type ProFeature } from "@/lib/show/plan";
import { useTrApp } from "@/lib/show/appI18n";
import { PRICES, useCurrency } from "@/lib/site/i18n";

export function ProDialog({ feature, onClose }: { feature: ProFeature; onClose: () => void }) {
  const tr = useTrApp();
  const pr = PRICES[useCurrency()[0]];
  return (
    <div className="fixed inset-0 z-[100000] flex backdrop-blur-sm items-center justify-center bg-background/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-standby bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-widest text-standby">StageCueShow Pro</span><button type="button" onClick={onClose} aria-label="Close" className="rounded px-2 py-1 text-muted-foreground">✕</button></div>
        <h2 className="mb-2 text-xl font-bold">{PRO_LABEL[feature]} {tr("er en Pro-funktion")}</h2>
        <p className="mb-4 text-sm text-muted-foreground">{tr("Din prøveperiode er slut. Med Pro får du forlyt, op til 32 individuelle kanaler, gruppe-cues og ubegrænsede scenemonitorer. Scenemonitorer er altid gratis for musikerne.")}</p>
        <ul className="mb-5 space-y-1 text-sm">
          <li>Monthly – {pr.monthly} / month</li><li>Yearly – {pr.yearly} / year</li><li>Lifetime – {pr.lifetime} one-time</li>
        </ul>
        <div className="flex gap-2">
          <a href="/pricing" target="_blank" rel="noreferrer" className="flex-1 rounded bg-standby px-4 py-2 text-center font-bold text-background">{tr("Se priser")}</a>
          <button onClick={onClose} className="rounded bg-secondary px-4 py-2">{tr("Ikke nu")}</button>
        </div>
      </div>
    </div>
  );
}
