/**
 * Ad conversion tracking (Google + Meta). Nothing is loaded and nothing is sent
 * until the visitor has said yes, and never inside the Windows app.
 */
import { isDesktop } from "@/lib/desktop";

/** Meta Pixel ID (public, like the Google measurement ID). Empty = Meta tracking off. */
export const META_PIXEL_ID = "1205745368801930";

export type AdsIds = { google: string; meta: string };
export type Consent = "granted" | "denied" | null;
export type Conversion = "sign_up" | "download" | "demo" | "purchase";
export type Detail = { value?: number; currency?: string; plan?: string };
type Store = Pick<Storage, "getItem" | "setItem">;

export const CONSENT_KEY = "stagecue.adsConsent";
export const CONSENT_OPEN_EVENT = "stagecue:consent-open";
const PURCHASE_KEY = "stagecue.pendingPurchase";

export const adsIds = (): AdsIds => ({
  google: (import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY"] as string | undefined) ?? "",
  meta: META_PIXEL_ID,
});
export const hasAds = (ids: AdsIds) => !!(ids.google || ids.meta);

export function readConsent(store: Pick<Storage, "getItem">): Consent {
  const v = store.getItem(CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : null;
}

/** The one rule for whether tracking may run. */
export const adsAllowed = (consent: Consent, ids: AdsIds, desktop: boolean) =>
  consent === "granted" && !desktop && hasAds(ids);

/** The visitor is only asked when there is something to say yes or no to. */
export const shouldAsk = (consent: Consent, ids: AdsIds, desktop: boolean) =>
  consent === null && !desktop && hasAds(ids);

/** What each conversion is called in Google and in Meta. */
export function adEvents(name: Conversion, d: Detail = {}) {
  const money = d.value != null ? { value: d.value, currency: d.currency ?? "DKK" } : {};
  switch (name) {
    case "sign_up": return { google: ["sign_up", { method: "email" }], meta: ["track", "CompleteRegistration", {}] } as const;
    case "download": return { google: ["generate_lead", { lead_source: "windows_download" }], meta: ["track", "Lead", { content_name: "Windows download" }] } as const;
    case "demo": return { google: ["demo_start", {}], meta: ["trackCustom", "DemoStart", {}] } as const;
    case "purchase": return {
      google: ["purchase", { ...money, items: d.plan ? [{ item_id: d.plan, item_name: d.plan }] : [] }],
      meta: ["track", "Purchase", { ...money, ...(d.plan ? { content_name: d.plan } : {}) }],
    } as const;
  }
}

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void }; _fbq?: unknown } & Record<string, unknown>;
let started = false;

const script = (src: string) => {
  const s = document.createElement("script");
  s.async = true; s.src = src;
  document.head.appendChild(s);
};

/** Loads the Google and Meta tags once — only when adsAllowed says so. */
export function startAds(ids: AdsIds = adsIds()): boolean {
  if (typeof window === "undefined") return false;
  if (!adsAllowed(readConsent(localStorage), ids, isDesktop())) return false;
  const w = window as unknown as W;
  if (ids.google) w[`ga-disable-${ids.google}`] = false;
  if (started) { w.fbq?.("consent", "grant"); return true; }
  started = true;
  if (ids.google) {
    script(`https://www.googletagmanager.com/gtag/js?id=${ids.google}`);
    w.dataLayer = w.dataLayer || [];
    // gtag.js needs the Arguments object, not an array.
    w.gtag = function gtag() { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    w.gtag("set", "developer_id.dZjgwMW", true);
    w.gtag("js", new Date());
    w.gtag("config", ids.google);
  }
  if (ids.meta) {
    const q: unknown[] = [];
    const fbq = ((...a: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...a); else q.push(a); }) as NonNullable<W["fbq"]>;
    fbq.queue = q; fbq.loaded = true; fbq.version = "2.0";
    w.fbq = fbq; w._fbq = fbq;
    script("https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", ids.meta, {}, { agent: "lovable" });
    fbq("track", "PageView");
  }
  return true;
}

/** Saves the visitor's answer and starts or stops tracking right away. */
export function setConsent(v: "granted" | "denied", ids: AdsIds = adsIds()) {
  localStorage.setItem(CONSENT_KEY, v);
  if (v === "granted") { startAds(ids); return; }
  const w = window as unknown as W;
  if (ids.google) w[`ga-disable-${ids.google}`] = true;
  if (started) w.fbq?.("consent", "revoke");
}

/** Reports a conversion; silently does nothing without consent. */
export function trackConversion(name: Conversion, detail: Detail = {}) {
  if (typeof window === "undefined" || !started) return;
  const ids = adsIds();
  if (!adsAllowed(readConsent(localStorage), ids, isDesktop())) return;
  const w = window as unknown as W, e = adEvents(name, detail);
  if (ids.google) w.gtag?.("event", ...e.google);
  if (ids.meta) w.fbq?.(...e.meta);
}

/** Checkout leaves the page, so the chosen plan is kept in this tab until payment returns. */
export function rememberPurchase(plan: string, value: number, store: Store = sessionStorage) {
  try { store.setItem(PURCHASE_KEY, JSON.stringify({ plan, value })); } catch { /* storage blocked */ }
}
/** Returns the remembered purchase once, so a reload never counts it twice. */
export function takePurchase(store: Store & Pick<Storage, "removeItem"> = sessionStorage): Detail | null {
  try {
    const raw = store.getItem(PURCHASE_KEY);
    if (!raw) return null;
    store.removeItem(PURCHASE_KEY);
    const p = JSON.parse(raw) as { plan?: unknown; value?: unknown };
    return typeof p.plan === "string" && typeof p.value === "number" ? { plan: p.plan, value: p.value, currency: "DKK" } : null;
  } catch { return null; }
}
