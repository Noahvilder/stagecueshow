import { CURRENCIES, CURRENCY_NAMES, useCurrency } from "@/lib/site/i18n";

/** One currency choice for the whole site: the pricing page and the account page read and write the same setting. */
export function CurrencyPicker({ className = "" }: { className?: string }) {
  const [cur, setCur] = useCurrency();
  return (
    <div role="group" aria-label="Currency" className={`flex flex-wrap items-center gap-2 text-sm ${className}`}>
      <span className="font-semibold text-muted-foreground">Currency</span>
      {CURRENCIES.map((c) => (
        <button key={c} type="button" onClick={() => setCur(c)} aria-pressed={cur === c}
          className={`rounded px-3 py-1.5 font-semibold ${cur === c ? "bg-go text-go-foreground" : "border border-border text-muted-foreground hover:text-foreground"}`}>{CURRENCY_NAMES[c]}</button>
      ))}
    </div>
  );
}
