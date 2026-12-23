/** True inside the StageCueShow Windows app (Tauri webview). */
export const isDesktop = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** The public site: in-app links to its pages open here in the computer's browser. */
export const SITE_ORIGIN = "https://stagecueshow.com";

/** Address the computer's own browser should open: links to the app's own pages become pages on the public site. Null when it is not a web link. */
export function externalUrl(href: string, base: string): string | null {
  let u: URL, b: URL;
  try { b = new URL(base); u = new URL(href, b); } catch { return null; }
  if (u.protocol === b.protocol && u.host === b.host) return SITE_ORIGIN + u.pathname + u.search + u.hash;
  return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
}

/** Open a link in a new tab; inside the Windows app in the computer's own browser, so the pult window stays on the show. */
export function openExternal(href: string): void {
  if (!isDesktop()) { window.open(href, "_blank"); return; }
  const url = externalUrl(href, location.href);
  const t = (window as unknown as { __TAURI_INTERNALS__?: { invoke: (c: string, a?: unknown) => Promise<unknown> } }).__TAURI_INTERNALS__;
  if (url && t) t.invoke("open_url", { url }).catch(() => {});
}

/** Sales/marketing pages that must never appear inside the desktop app. */
const SALES = ["/", "/download", "/support"];

/** Make the desktop window behave like software: no browser back, no sales pages, and web links open in the computer's browser. */
export function installDesktopGuards(navigate: (to: string) => void): () => void {
  if (!isDesktop()) return () => {};
  const guard = () => { if (SALES.includes(location.pathname)) navigate("/hub"); };
  guard();
  const key = (e: KeyboardEvent) => { if ((e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) || e.key === "BrowserBack" || e.key === "BrowserForward") e.preventDefault(); };
  const mouse = (e: MouseEvent) => { if (e.button === 3 || e.button === 4) e.preventDefault(); };
  const click = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a?.href) return;
    const u = new URL(a.href, location.href);
    // New-tab links and links to other sites open in the computer's browser; the app window never leaves the app.
    if (a.target === "_blank" || u.origin !== location.origin) { e.preventDefault(); openExternal(u.href); }
    else if (SALES.includes(u.pathname)) { e.preventDefault(); navigate("/hub"); }
  };
  const pop = () => guard();
  // Right-click never opens the browser's menu with "Inspect" in the show window.
  const menu = (e: MouseEvent) => { e.preventDefault(); };
  window.addEventListener("keydown", key, true);
  window.addEventListener("mouseup", mouse, true);
  window.addEventListener("mousedown", mouse, true);
  document.addEventListener("click", click, true);
  document.addEventListener("contextmenu", menu, true);
  window.addEventListener("popstate", pop);
  return () => { window.removeEventListener("keydown", key, true); window.removeEventListener("mouseup", mouse, true); window.removeEventListener("mousedown", mouse, true); document.removeEventListener("click", click, true); document.removeEventListener("contextmenu", menu, true); window.removeEventListener("popstate", pop); };
}

/** True when running from the bundled offline files inside the Windows app (shows stored locally, always Pro). */
export const isDesktopBundle = () => isDesktop() && (location.protocol === "tauri:" || location.hostname === "tauri.localhost");

const FORCE = "stagecue.forceOffline";
/** User chose "Fortsæt offline" on the login screen (lasts until the app is closed). */
export const setForceOffline = (on: boolean) => { if (on) sessionStorage.setItem(FORCE, "1"); else sessionStorage.removeItem(FORCE); };

/** Windows app without internet (no Wi-Fi) or user chose to continue offline. Online = full account + admin in-app. */
export const isOffline = () => isDesktopBundle() && (!navigator.onLine || sessionStorage.getItem(FORCE) === "1");
