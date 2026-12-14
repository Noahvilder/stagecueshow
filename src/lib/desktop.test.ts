import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LANGS } from "@/lib/site/i18n";
import { externalUrl } from "./desktop";

describe("links opened from the Windows app", () => {
  const app = "http://tauri.localhost/show/abc";
  it("sends the app's own pages to the public site", () => {
    expect(externalUrl("/support#ticket", app)).toBe("https://stagecueshow.com/support#ticket");
    expect(externalUrl("http://tauri.localhost/view?code=123&monitor=a", app)).toBe("https://stagecueshow.com/view?code=123&monitor=a");
  });
  it("keeps other web addresses as they are", () => {
    expect(externalUrl("https://art-net.org.uk/", app)).toBe("https://art-net.org.uk/");
    expect(externalUrl("http://192.168.1.45:4850/?monitor=x", app)).toBe("http://192.168.1.45:4850/?monitor=x");
  });
  it("never hands over anything that is not a web address", () => {
    expect(externalUrl("file:///C:/Windows/System32/calc.exe", app)).toBeNull();
    expect(externalUrl("javascript:alert(1)", app)).toBeNull();
    expect(externalUrl("mailto:a@b.dk", app)).toBeNull();
  });
});

describe("local Wi-Fi stage monitor", () => {
  it("has every text in all languages", () => {
    const html = readFileSync(join(process.cwd(), "src-tauri/src/viewer.html"), "utf8");
    const T = JSON.parse(/^var T=(\{.*\});$/m.exec(html)![1]!) as Record<string, Record<string, string>>;
    const keys = Object.keys(T["da"]!).sort();
    expect(keys.length).toBeGreaterThan(5);
    for (const l of LANGS) {
      expect(Object.keys(T[l] ?? {}).sort(), l).toEqual(keys);
      for (const k of keys) expect(T[l]![k], `${l}.${k}`).toBeTruthy();
    }
    expect(html.replace(/^var T=.*$/m, "")).not.toMatch(/Forbinder|Venter på|Stikord|Min note|Næste|Klar/);
  });
});
