/** A post-sign-in target is accepted only when it is a plain path on this site; anything a browser could read as another host is dropped. */
export function safeRedirect(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//")) return undefined;
  // Browsers treat "\" like "/" and strip tabs/newlines, so "/\evil.com" or "/\t/evil.com" would leave the site.
  if (/[\\\u0000-\u001f\u007f]/.test(v)) return undefined;
  try { if (new URL(v, "https://site.invalid").origin !== "https://site.invalid") return undefined; } catch { return undefined; }
  return v;
}
