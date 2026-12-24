import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { externalUrl, installDesktopGuards } from "./desktop";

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
  it("has a complete English interface without a language selector", () => {
    const html = readFileSync(join(process.cwd(), "src-tauri/src/viewer.html"), "utf8");
    const t = JSON.parse(/^var t=(\{.*\});$/m.exec(html)![1]!) as Record<string, string>;
    expect(Object.keys(t).length).toBeGreaterThan(5);
    for (const value of Object.values(t)) expect(value).toBeTruthy();
    expect(html).toContain('lang="en"');
    expect(html).not.toMatch(/Forbinder|Venter på|Stikord|Min note|Næste|Klar|Bühnenmonitor/);
    expect(html).not.toContain('q.get("lang")');
  });
});

describe("desktop window guards", () => {
  it("blocks the browser right-click menu so Inspect never appears", () => {
    const w = window as unknown as Record<string, unknown>;
    w["__TAURI_INTERNALS__"] = { invoke: () => Promise.resolve() };
    try {
      const dispose = installDesktopGuards(() => {});
      const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      document.body.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
      dispose();
      const e2 = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      document.body.dispatchEvent(e2);
      expect(e2.defaultPrevented).toBe(false);
    } finally {
      delete w["__TAURI_INTERNALS__"];
    }
  });
});
