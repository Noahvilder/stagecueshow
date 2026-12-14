import { FALLBACK_RELEASE, parseReleaseManifest, RELEASE_MANIFEST_URL, type LatestRelease } from "./release";

export async function fetchLatestRelease(): Promise<LatestRelease> {
  try {
    const response = await fetch(RELEASE_MANIFEST_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error("Release manifest lookup failed", response.status);
      return FALLBACK_RELEASE;
    }
    const release = parseReleaseManifest(await response.json());
    if (release) return release;
    console.error("Release manifest is invalid");
  } catch (error) {
    console.error("Release manifest lookup error", error);
  }
  return FALLBACK_RELEASE;
}