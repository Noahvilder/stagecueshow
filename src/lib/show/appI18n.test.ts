import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { hasTr, loc, tn, trApp } from "./appI18n";

/** Every legacy Danish source key handed to tr()/tn() must have an English row. */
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
  it("has an English text for every legacy source key used in the app", () => {
    const missing = [...usedTexts()].filter(([k]) => !hasTr(k)).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it("keeps placeholders and fills their arguments", () => {
    for (const [k] of usedTexts()) {
      const want = (k.match(/\{\d+\}/g) ?? []).sort().join();
      expect((trApp(k, "en").match(/\{\d+\}/g) ?? []).sort().join(), k).toBe(want);
    }
    expect(trApp("Gem automatisk: hver {0} min…", "en", 5)).toBe("Auto-save: every 5 min…");
  });

  it("uses Scene for show sections instead of Song", () => {
    expect(tn("+ Sang")).toBe("+ Scene");
    expect(tn("Sang {0}", 2)).toBe("Scene 2");
    expect(tn("Auto-stop mellem sange")).toBe("Auto-stop between scenes");
    expect(tn("Slet sang og alle dens cues?")).toBe("Delete scene and all its cues?");
  });

  it("leaves unknown English and user text unchanged", () => {
    expect(trApp("My own cue text", "en")).toBe("My own cue text");
    expect(tn("Luk")).toBe("Close");
    expect(loc({ a: "Luk" }).a).toBe("Close");
    localStorage.setItem("stagecue.lang", "de");
    expect(tn("Luk")).toBe("Close");
    expect(loc({ id: "Luk", label: "Luk" }, ["label"])).toMatchObject({ id: "Luk", label: "Close" });
    localStorage.removeItem("stagecue.lang");
  });
});
