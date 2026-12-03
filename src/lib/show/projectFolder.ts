import type { Lang } from "@/lib/site/i18n";
import type { Cue, Show } from "./types";

export const AUDIO_EXT = /\.(mp3|wav|aiff?|flac|m4a|ogg|aac|opus)$/i;
export const VISUAL_EXT = /\.(mp4|webm|mov|m4v|png|jpe?g|webp|gif|avif)$/i;
export const isMediaFile = (name: string) => AUDIO_EXT.test(name) || VISUAL_EXT.test(name);

/** Audio sub-folder name per app language. */
export const AUDIO_DIR: Record<Lang, string> = {
  en: "Audio", da: "Lydfiler", de: "Audiodateien", fr: "Fichiers audio", es: "Archivos de audio", sv: "Ljudfiler", no: "Lydfiler",
};
export const SHOW_FILE = "show.stagecue.json";

export interface AudioRef { fileId: string; fileName: string }

/** Every local media reference, including group children and soundboard pads.
 * The historical audio folder/name map is retained for archive compatibility. */
export function audioRefs(show: Show): AudioRef[] {
  const out = new Map<string, string>();
  const walk = (cues: Cue[]) => {
    for (const c of cues) {
      if ((c.type === "audio" || c.type === "video" || c.type === "image") && c.fileId) out.set(c.fileId, c.fileName || c.fileId);
      if (c.type === "group" && Array.isArray(c.children)) walk(c.children);
    }
  };
  for (const s of show.songs) walk(s.cues);
  walk(show.cart ?? []);
  return [...out].map(([fileId, fileName]) => ({ fileId, fileName }));
}

const clean = (n: string) => n.replace(/[\\/:*?"<>|]/g, "_").trim() || "lyd";

/** Unique file name on disk for each fileId (duplicates get " (2)" etc.). */
export function diskNames(refs: AudioRef[]): Record<string, string> {
  const used = new Set<string>(); const out: Record<string, string> = {};
  for (const r of refs) {
    const base = clean(r.fileName); const dot = base.lastIndexOf(".");
    const stem = dot > 0 ? base.slice(0, dot) : base; const ext = dot > 0 ? base.slice(dot) : "";
    let name = base; let i = 2;
    while (used.has(name.toLowerCase())) name = `${stem} (${i++})${ext}`;
    used.add(name.toLowerCase()); out[r.fileId] = name;
  }
  return out;
}

/** Match missing refs to found files by name (saved map first, then cue file name), case-insensitive, any folder. */
export function matchFiles<F extends { name: string }>(missing: AudioRef[], files: F[], saved?: Record<string, string>): Record<string, F> {
  const byName = new Map<string, F>();
  for (const f of files) if (!byName.has(f.name.toLowerCase())) byName.set(f.name.toLowerCase(), f);
  const out: Record<string, F> = {};
  for (const r of missing) {
    const hit = (saved?.[r.fileId] && byName.get(saved[r.fileId]!.toLowerCase())) || byName.get(r.fileName.toLowerCase());
    if (hit) out[r.fileId] = hit;
  }
  return out;
}
