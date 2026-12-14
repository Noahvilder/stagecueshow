import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { LANGS } from "@/lib/site/i18n";
import { hasTr, loc, tn, trApp } from "./appI18n";

/** Every text handed to tr()/tn() in the source must exist in all six languages. */
function usedTexts(): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) { if (!/components\/ui$|integrations$/.test(p)) walk(p); continue; }
      if (!/\.tsx?$/.test(f) || /\.test\.|appI18n/.test(f)) continue;
      const src = readFileSync(p, "utf8");
      for (const m of src.matchAll(/\b(?:tr|tn)\(("(?:[^"\\]|\\.)*")/g)) out.set(JSON.parse(m[1]!) as string, p);
    }
  };
  walk(join(process.cwd(), "src"));
  return out;
}

describe("app translations", () => {
  it("has every text used in the app in all languages", () => {
    const missing = [...usedTexts()].filter(([k]) => !hasTr(k)).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it("keeps placeholders and fills them in every language", () => {
    for (const [k] of usedTexts()) {
      const want = (k.match(/\{\d+\}/g) ?? []).sort().join();
      for (const l of LANGS) if (l !== "da") expect((trApp(k, l).match(/\{\d+\}/g) ?? []).sort().join(), `${l}: ${k}`).toBe(want);
    }
    expect(trApp("Gem automatisk: hver {0} min…", "en", 5)).toBe("Auto-save: every 5 min…");
    expect(trApp("Gem automatisk: hver {0} min…", "da", 5)).toBe("Gem automatisk: hver 5 min…");
  });

  it("translates the autosave menu entry that used to stay Danish", () => {
    for (const l of LANGS) if (l !== "da") expect(trApp("Gem automatisk: Fra…", l)).not.toBe("Gem automatisk: Fra…");
  });

  it("leaves user text and Danish untouched", () => {
    expect(trApp("Min egen cue-tekst", "de")).toBe("Min egen cue-tekst");
    expect(tn("Luk")).toBe("Luk");
    expect(loc({ a: "Luk" }).a).toBe("Luk");
    localStorage.setItem("stagecue.lang", "de");
    expect(tn("Luk")).toBe("Schließen");
    expect(loc({ id: "Luk", label: "Luk" }, ["label"])).toMatchObject({ id: "Luk", label: "Schließen" });
    localStorage.removeItem("stagecue.lang");
  });
});
