import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findLanding, LANDING, LANDING_UI, landingHead, landingUrl, landingUrls, TOPICS } from "./landing";

describe("search landing pages", () => {
  it("has every topic fully written in English", () => {
    for (const topic of TOPICS) {
      const p = LANDING[topic].en;
      for (const text of [p.slug, p.label, p.title, p.desc, p.h1, p.intro, ...p.who, ...p.points.flat(), ...(p.rows ?? []).flat()]) {
        expect(text.trim().length, topic).toBeGreaterThan(0);
      }
      expect(p.points.length, topic).toBe(4);
      expect(p.who.length, topic).toBe(3);
      // Longer texts are cut off in search results.
      expect(p.title.length, `${topic} title`).toBeLessThanOrEqual(62);
      expect(p.desc.length, `${topic} description`).toBeLessThanOrEqual(160);
      expect(p.slug, topic).toMatch(/^[a-z0-9-]+$/);
    }
    for (const text of Object.values(LANDING_UI.en)) expect(text.length).toBeGreaterThan(0);
  });

  it("gives every page its own English address that no other page uses", () => {
    const urls = landingUrls();
    expect(urls.length).toBe(TOPICS.length);
    expect(new Set(urls).size).toBe(urls.length);
    for (const topic of TOPICS) {
      const slug = LANDING[topic].en.slug;
      expect(findLanding(slug)).toEqual({ topic, lang: "en" });
      expect(existsSync(`src/routes/${slug}.tsx`), slug).toBe(false);
    }
    expect(findLanding("priser")).toBeUndefined();
  });

  it("keeps the English addresses and removes the old translated ones", () => {
    expect(findLanding("qlab-alternative-windows")).toEqual({ topic: "qlab", lang: "en" });
    expect(findLanding("show-control-software")).toEqual({ topic: "showcontrol", lang: "en" });
    expect(findLanding("backing-track-player")).toEqual({ topic: "backing", lang: "en" });
    expect(findLanding("qlab-alternative-windows-de")).toBeUndefined();
  });

  it("points each page at itself as the English default", () => {
    const head = landingHead("backing");
    const self = landingUrl("backing");
    expect(head.links[0]).toEqual({ rel: "canonical", href: self });
    expect(head.meta).toContainEqual({ property: "og:url", content: self });
    expect(head.meta).toContainEqual({ property: "og:locale", content: "en_US" });
    const alternates = head.links.filter((l) => l.rel === "alternate");
    expect(alternates).toEqual([
      { rel: "alternate", hrefLang: "en", href: self },
      { rel: "alternate", hrefLang: "x-default", href: self },
    ]);
  });

  it("lists every landing page in the sitemap", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    for (const url of landingUrls()) expect(sitemap, url).toContain(`<loc>${url}</loc>`);
  });
});
