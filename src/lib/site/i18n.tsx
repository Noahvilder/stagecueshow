import { useEffect, useState } from "react";

/** The website and the console are English only. The older language codes stay in the type so stored translation tables still compile; nothing selects them. */
export type Lang = "en" | "da" | "de" | "fr" | "es" | "sv" | "no";
export const LANGS: Lang[] = ["en"];

export type Currency = "usd" | "eur" | "dkk";
export const CURRENCIES: Currency[] = ["usd", "eur", "dkk"];
export const CURRENCY_NAMES: Record<Currency, string> = { usd: "USD ($)", eur: "EUR (€)", dkk: "DKK (kr.)" };
/** Displayed price per plan in each currency the visitor can choose. */
export const PRICES: Record<Currency, { monthly: string; yearly: string; lifetime: string }> = {
  usd: { monthly: "$9.99", yearly: "$79", lifetime: "$149" },
  eur: { monthly: "€9.99", yearly: "€79", lifetime: "€149" },
  dkk: { monthly: "79 kr.", yearly: "699 kr.", lifetime: "1,499 kr." },
};

const KEY = "stagecue.currency";
const EVT = "stagecue:currency";
const EURO = ["de", "fr", "es", "it", "nl", "pt", "fi", "el", "et", "lv", "lt", "sk", "sl", "mt", "ga", "hr"];
/** First guess from the browser's language; the visitor's own choice always wins. */
export function guessCurrency(nav?: string): Currency {
  const l = (nav ?? "").slice(0, 2).toLowerCase();
  return l === "da" ? "dkk" : EURO.includes(l) ? "eur" : "usd";
}
/** USD on the server and on first paint, then the saved choice or the browser's guess. */
export function useCurrency(): [Currency, (c: Currency) => void] {
  const [cur, setCur] = useState<Currency>("usd");
  useEffect(() => {
    const read = () => { const s = localStorage.getItem(KEY) as Currency | null; setCur(s && CURRENCIES.includes(s) ? s : guessCurrency(navigator.language)); };
    read();
    window.addEventListener(EVT, read);
    return () => window.removeEventListener(EVT, read);
  }, []);
  return [cur, (c) => { localStorage.setItem(KEY, c); window.dispatchEvent(new Event(EVT)); }];
}
