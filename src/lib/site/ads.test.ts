import { describe, expect, it } from "vitest";
import { adEvents, adsAllowed, adsIds, CONSENT_KEY, readConsent, rememberPurchase, shouldAsk, takePurchase } from "./ads";

const both = { google: "G-TEST", meta: "123" }, none = { google: "", meta: "" };
const store = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
};

describe("ad tracking consent", () => {
  it("never tracks before the visitor has said yes", () => {
    expect(adsAllowed(null, both, false)).toBe(false);
    expect(adsAllowed("denied", both, false)).toBe(false);
    expect(adsAllowed("granted", both, false)).toBe(true);
  });
  it("never tracks inside the Windows app, even with a stored yes", () => {
    expect(adsAllowed("granted", both, true)).toBe(false);
    expect(shouldAsk(null, both, true)).toBe(false);
  });
  it("neither asks nor tracks when no ad system is set up", () => {
    expect(shouldAsk(null, none, false)).toBe(false);
    expect(adsAllowed("granted", none, false)).toBe(false);
  });
  it("asks once and treats unknown stored values as no answer", () => {
    expect(shouldAsk(readConsent(store()), both, false)).toBe(true);
    expect(readConsent(store({ [CONSENT_KEY]: "maybe" }))).toBe(null);
    expect(shouldAsk(readConsent(store({ [CONSENT_KEY]: "denied" })), both, false)).toBe(false);
  });
});

describe("conversions", () => {
  it("uses the StageCueShow Meta pixel and asks visitors before loading it", () => {
    expect(adsIds().meta).toBe("1205745368801930");
    expect(shouldAsk(null, adsIds(), false)).toBe(true);
    expect(adsAllowed(null, adsIds(), false)).toBe(false);
  });
  it("reports a purchase with its price in DKK to both systems", () => {
    const e = adEvents("purchase", { plan: "pro_yearly", value: 699 });
    expect(e.google).toEqual(["purchase", { value: 699, currency: "DKK", items: [{ item_id: "pro_yearly", item_name: "pro_yearly" }] }]);
    expect(e.meta).toEqual(["track", "Purchase", { value: 699, currency: "DKK", content_name: "pro_yearly" }]);
  });
  it("counts a remembered purchase only once", () => {
    const s = store();
    rememberPurchase("pro_lifetime", 1499, s);
    expect(takePurchase(s)).toEqual({ plan: "pro_lifetime", value: 1499, currency: "DKK" });
    expect(takePurchase(s)).toBe(null);
  });
});
