import { z } from "zod";

export type LatestRelease = { version: string; name: string; url: string };

export const RELEASE_MANIFEST_URL = "https://github.com/Noahvilder/stagecueshow/releases/latest/download/latest.json";

// A verified published installer, not a version label applied to an older binary.
export const FALLBACK_RELEASE: LatestRelease = {
  version: "0.1.8",
  name: "StageCueShow_0.1.8_x64-setup.exe",
  url: "https://github.com/Noahvilder/stagecueshow/releases/download/v0.1.8/StageCueShow_0.1.8_x64-setup.exe",
};

const manifestSchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/),
  platforms: z.object({ "windows-x86_64": z.object({ url: z.string().url() }) }),
});

export function parseReleaseManifest(input: unknown): LatestRelease | null {
  const parsed = manifestSchema.safeParse(input);
  if (!parsed.success) return null;
  const { version, platforms } = parsed.data;
  const url = new URL(platforms["windows-x86_64"].url);
  const name = url.pathname.split("/").pop();
  if (url.origin !== "https://github.com" || url.username || url.password || url.search || url.hash ||
      !url.pathname.startsWith("/Noahvilder/stagecueshow/releases/download/") || !name?.endsWith("-setup.exe")) return null;
  return { version, name, url: url.href };
}