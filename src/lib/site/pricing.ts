import { PRICES, type Currency } from "./i18n";

/** Compare the displayed annual price with twelve displayed monthly payments. */
export function yearlySavingPercent(cur: Currency): number {
  const number = (price: string) => Number(price.replace(/[^\d.]/g, "").replace(/\.$/, ""));
  const monthly = number(PRICES[cur].monthly);
  const yearly = number(PRICES[cur].yearly);
  return Math.max(0, Math.floor((1 - yearly / (monthly * 12)) * 100));
}
