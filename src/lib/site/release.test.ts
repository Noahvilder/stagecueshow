import { afterEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_RELEASE, parseReleaseManifest, RELEASE_MANIFEST_URL } from "./release";
import { fetchLatestRelease } from "./release.server";

const manifest = {
  version: "0.1.8",
  platforms: { "windows-x86_64": { url: FALLBACK_RELEASE.url, signature: "test" } },
};

afterEach(() => vi.restoreAllMocks());

describe("Windows release manifest", () => {
  it("reads the same version and installer as the updater", () => {
    expect(parseReleaseManifest(manifest)).toEqual(FALLBACK_RELEASE);
  });

  it("uses the manifest rather than the rate-limited API and follows future releases", async () => {
    const next = { version: "0.1.9", name: "StageCueShow_0.1.9_x64-setup.exe", url: FALLBACK_RELEASE.url.replaceAll("0.1.8", "0.1.9") };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      version: next.version, platforms: { "windows-x86_64": { url: next.url } },
    })));
    expect(await fetchLatestRelease()).toEqual(next);
    expect(fetchMock).toHaveBeenCalledWith(RELEASE_MANIFEST_URL, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it("keeps the fallback version paired with the actual 0.1.8 installer on HTTP failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("Unavailable", { status: 403 }));
    expect(await fetchLatestRelease()).toEqual(FALLBACK_RELEASE);
    expect(FALLBACK_RELEASE.url).toContain(`/v${FALLBACK_RELEASE.version}/${FALLBACK_RELEASE.name}`);
  });

  it("falls back on a network failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline"));
    expect(await fetchLatestRelease()).toEqual(FALLBACK_RELEASE);
  });

  it.each([null, {}, { ...manifest, platforms: {} }, { ...manifest, version: "invalid" },
    { ...manifest, platforms: { "windows-x86_64": { url: "https://example.com/other-setup.exe" } } }])(
    "rejects invalid manifests or unrelated download URLs: %j", (input) => {
      expect(parseReleaseManifest(input)).toBeNull();
    },
  );

  it("falls back when the response is not JSON or has no Windows installer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("not json"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ version: "0.1.9", platforms: {} })));
    expect(await fetchLatestRelease()).toEqual(FALLBACK_RELEASE);
    expect(await fetchLatestRelease()).toEqual(FALLBACK_RELEASE);
  });
});