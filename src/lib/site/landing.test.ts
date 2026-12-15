import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGS } from "./i18n";
import { findLanding, LANDING, LANDING_UI, landingHead, landingUrl, landingUrls, TOPICS } from "./landing";

describe("search landing pages", () => {
  it("has every topic fully written in all seven languages", () => {
    for (const topic of TOPICS) {
      for (const lang of LANGS) {
        const p = LANDING[topic][lang];
        const where = `${topic}/${lang}`;
        for (const text of [p.slug, p.label, p.title, p.desc, p.h1, p.intro, ...p.who, ...p.points.flat(), ...(p.rows ?? []).flat()]) {
          expect(text.trim().length, where).toBeGreaterThan(0);
        }
        expect(p.points.length, where).toBe(4);
        expect(p.who.length, where).toBe(3);
        expect(p.rows?.length, where).toBe(LANDING[topic].en.rows?.length);
        // Longer texts are cut off in search results.
        expect(p.title.length, `${where} title`).toBeLessThanOrEqual(62);
        expect(p.desc.length, `${where} description`).toBeLessThanOrEqual(160);
        expect(p.slug, where).toMatch(/^[a-z0-9-]+$/);
      }
    }
    for (const lang of LANGS) for (const text of Object.values(LANDING_UI[lang])) expect(text.length, lang).toBeGreaterThan(0);
  });

  it("gives every page its own address that no other page uses", () => {
    const urls = landingUrls();
    expect(urls.length).toBe(TOPICS.length * LANGS.length);
    expect(new Set(urls).size).toBe(urls.length);
    for (const topic of TOPICS) {
      for (const lang of LANGS) {
        const slug = LANDING[topic][lang].slug;
        expect(findLanding(slug)).toEqual({ topic, lang });
        expect(existsSync(`src/routes/${slug}.tsx`), slug).toBe(false);
      }
    }
    expect(findLanding("priser")).toBeUndefined();
  });

  it("keeps the two addresses that were already published", () => {
    expect(findLanding("qlab-alternative-windows")).toEqual({ topic: "qlab", lang: "en" });
    expect(findLanding("qlab-alternative-windows-de")).toEqual({ topic: "qlab", lang: "de" });
  });

  it("points each page at itself and at the same topic in the other languages", () => {
    const head = landingHead("backing", "da");
    const self = landingUrl("backing", "da");
    expect(head.links[0]).toEqual({ rel: "canonical", href: self });
    expect(head.meta).toContainEqual({ property: "og:url", content: self });
    const alternates = head.links.filter((l) => l.rel === "alternate");
    expect(alternates.length).toBe(LANGS.length + 1);
    expect(alternates).toContainEqual({ rel: "alternate", hrefLang: "da", href: self });
    expect(alternates).toContainEqual({ rel: "alternate", hrefLang: "nb", href: landingUrl("backing", "no") });
    expect(alternates).toContainEqual({ rel: "alternate", hrefLang: "x-default", href: landingUrl("backing", "en") });
  });

  it("lists every landing page in the sitemap", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    for (const url of landingUrls()) expect(sitemap, url).toContain(`<loc>${url}</loc>`);
  });
});
