import { describe, it, expect } from "vitest";
import { guessCurrency, LANGS, PRICES } from "./i18n";
describe("site language and currency", () => {
  it("is English only", () => { expect(LANGS).toEqual(["en"]); });
  it("offers dollars, euros and Danish kroner", () => {
    expect(Object.keys(PRICES)).toEqual(["usd", "eur", "dkk"]);
    expect(PRICES.usd).toEqual({ monthly: "$9.99", yearly: "$79", lifetime: "$149" });
  });
  it("guesses the currency from the browser language", () => {
    expect(guessCurrency("da-DK")).toBe("dkk");
    expect(guessCurrency("de-AT")).toBe("eur");
    expect(guessCurrency("en-US")).toBe("usd");
    expect(guessCurrency("ja-JP")).toBe("usd");
  });
});
