import { PRICES, type Lang } from "./i18n";

/** Compare the displayed annual price with twelve displayed monthly payments. */
export function yearlySavingPercent(lang: Lang): number {
  const number = (price: string) => Number(
    lang === "en" ? price.replace(/[^\d.]/g, "") : price.replace(/[^\d,]/g, "").replace(",", "."),
  );
  const monthly = number(PRICES[lang].monthly);
  const yearly = number(PRICES[lang].yearly);
  return Math.max(0, Math.floor((1 - yearly / (monthly * 12)) * 100));
}