import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { tn } from "@/lib/show/appI18n";
import type { Show } from "./types";
import { audioRefs } from "./projectFolder";

/** Shared traversal also includes visual media; keep the archive path compatible. */
export function collectFileIds(show: Show): string[] {
  return audioRefs(show).map((ref) => ref.fileId);
}

export function packArchive(show: Show, audio: Record<string, Uint8Array>): Uint8Array {
  const files: Record<string, Uint8Array> = { "show.json": strToU8(JSON.stringify(show)) };
  for (const [id, bytes] of Object.entries(audio)) files[`audio/${id}`] = [bytes, { level: 0 }] as any;
  return zipSync(files);
}

export function unpackArchive(data: Uint8Array): { showJson: string; audio: Record<string, Uint8Array> } {
  const files = unzipSync(data);
  if (!files["show.json"]) throw new Error(tn("Ugyldig backup: show.json mangler"));
  const audio: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) if (k.startsWith("audio/")) audio[k.slice(6)] = v;
  return { showJson: strFromU8(files["show.json"]), audio };
}
