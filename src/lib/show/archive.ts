import { inflateSync } from "fflate";
import { tn } from "@/lib/show/appI18n";
import type { Show } from "./types";
import { audioRefs } from "./projectFolder";

/** Shared traversal also includes visual media; keep the archive path compatible. */
export function collectFileIds(show: Show): string[] {
  return audioRefs(show).map((ref) => ref.fileId);
}

/* The show file is a plain zip: every media file stored uncompressed under audio/<id>,
 * then show.json, then the directory. Media is never held in memory: it is written and
 * read as Blob slices, and zip64 fields appear only past 4 GB so older versions still open it. */

export type Part = Uint8Array | Blob;
export interface Entry { name: string; crc: number; size: number; offset: number }
/** Where the media ends in a written file, so a later save can replace only the show data. */
export interface Layout { media: Entry[]; tail: number; size: number }
export interface Media { id: string; blob: Blob }

const BIG = 0xffffffff;
const MEDIA = "audio/";
const SHOW = "show.json";
const enc = new TextEncoder();
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
const crcStep = (c: number, b: Uint8Array) => { for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]!) & 255]! ^ (c >>> 8); return c; };

export async function crc32(blob: Blob): Promise<number> {
  let c = ~0;
  for (let at = 0; at < blob.size; at += 8 << 20) c = crcStep(c, new Uint8Array(await blob.slice(at, at + (8 << 20)).arrayBuffer()));
  return ~c >>> 0;
}

const put64 = (v: DataView, at: number, n: number) => { v.setUint32(at, n >>> 0, true); v.setUint32(at + 4, Math.floor(n / 2 ** 32), true); };
const get64 = (v: DataView, at: number) => v.getUint32(at, true) + v.getUint32(at + 4, true) * 2 ** 32;

function localHeader(e: Entry): Uint8Array {
  const name = enc.encode(e.name); const z = e.size >= BIG;
  const b = new Uint8Array(30 + name.length + (z ? 20 : 0)); const v = new DataView(b.buffer);
  v.setUint32(0, 0x04034b50, true); v.setUint16(4, z ? 45 : 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 0x21, true);
  v.setUint32(14, e.crc, true); v.setUint32(18, z ? BIG : e.size, true); v.setUint32(22, z ? BIG : e.size, true);
  v.setUint16(26, name.length, true); v.setUint16(28, z ? 20 : 0, true); b.set(name, 30);
  if (z) { const x = 30 + name.length; v.setUint16(x, 1, true); v.setUint16(x + 2, 16, true); put64(v, x + 4, e.size); put64(v, x + 12, e.size); }
  return b;
}

function centralHeader(e: Entry): Uint8Array {
  const name = enc.encode(e.name); const zs = e.size >= BIG; const zo = e.offset >= BIG;
  const extra = zs || zo ? 4 + (zs ? 16 : 0) + (zo ? 8 : 0) : 0;
  const b = new Uint8Array(46 + name.length + extra); const v = new DataView(b.buffer);
  v.setUint32(0, 0x02014b50, true); v.setUint16(4, 45, true); v.setUint16(6, extra ? 45 : 20, true); v.setUint16(8, 0x800, true); v.setUint16(14, 0x21, true);
  v.setUint32(16, e.crc, true); v.setUint32(20, zs ? BIG : e.size, true); v.setUint32(24, zs ? BIG : e.size, true);
  v.setUint16(28, name.length, true); v.setUint16(30, extra, true); v.setUint32(42, zo ? BIG : e.offset, true); b.set(name, 46);
  if (extra) {
    let x = 46 + name.length; v.setUint16(x, 1, true); v.setUint16(x + 2, extra - 4, true); x += 4;
    if (zs) { put64(v, x, e.size); put64(v, x + 8, e.size); x += 16; }
    if (zo) put64(v, x, e.offset);
  }
  return b;
}

function endRecords(count: number, dirOffset: number, dirSize: number): Uint8Array {
  const z = count >= 0xffff || dirOffset >= BIG || dirSize >= BIG;
  const x = z ? 76 : 0; const b = new Uint8Array(x + 22); const v = new DataView(b.buffer);
  if (z) {
    v.setUint32(0, 0x06064b50, true); put64(v, 4, 44); v.setUint16(12, 45, true); v.setUint16(14, 45, true);
    put64(v, 24, count); put64(v, 32, count); put64(v, 40, dirSize); put64(v, 48, dirOffset);
    v.setUint32(56, 0x07064b50, true); put64(v, 64, dirOffset + dirSize); v.setUint32(72, 1, true);
  }
  v.setUint32(x, 0x06054b50, true); v.setUint16(x + 8, Math.min(count, 0xffff), true); v.setUint16(x + 10, Math.min(count, 0xffff), true);
  v.setUint32(x + 12, Math.min(dirSize, BIG), true); v.setUint32(x + 16, Math.min(dirOffset, BIG), true);
  return b;
}

function concat(list: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(list.reduce((n, b) => n + b.length, 0)); let at = 0;
  for (const b of list) { out.set(b, at); at += b.length; }
  return out;
}

/** Everything after the media: the show data and the directory of the whole file. */
export function showFileTail(showJson: string, media: Entry[], tail: number): { part: Uint8Array; layout: Layout } {
  const data = enc.encode(showJson);
  const show: Entry = { name: SHOW, crc: ~crcStep(~0, data) >>> 0, size: data.length, offset: tail };
  const head = localHeader(show); const dir = concat([...media, show].map(centralHeader));
  const part = concat([head, data, dir, endRecords(media.length + 1, tail + head.length + data.length, dir.length)]);
  return { part, layout: { media, tail, size: tail + part.length } };
}

/** The whole show file as parts to write in order; `crcs` remembers checksums between saves. */
export async function showFileParts(showJson: string, media: Media[], crcs = new Map<string, number>()): Promise<{ parts: Part[]; layout: Layout }> {
  const parts: Part[] = []; const entries: Entry[] = []; let at = 0;
  for (const m of media) {
    const key = `${m.id}:${m.blob.size}`; const crc = crcs.get(key) ?? (await crc32(m.blob)); crcs.set(key, crc);
    const e: Entry = { name: MEDIA + m.id, crc, size: m.blob.size, offset: at };
    const head = localHeader(e); parts.push(head, m.blob); at += head.length + m.blob.size; entries.push(e);
  }
  const t = showFileTail(showJson, entries, at); parts.push(t.part);
  return { parts, layout: t.layout };
}

/** True when the file on disk already holds exactly this media, in this order. */
export function sameMedia(layout: Layout, media: Media[]): boolean {
  return layout.media.length === media.length && media.every((m, i) => layout.media[i]!.name === MEDIA + m.id && layout.media[i]!.size === m.blob.size);
}

const TYPES: Record<string, string> = {
  mp3: "audio/mpeg", wav: "audio/wav", aif: "audio/aiff", aiff: "audio/aiff", flac: "audio/flac", m4a: "audio/mp4", ogg: "audio/ogg", aac: "audio/aac", opus: "audio/ogg",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/mp4",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif",
};
/** Media type from the file name, so video and images open the same after a round trip. */
export const mediaType = (name = ""): string => TYPES[name.slice(name.lastIndexOf(".") + 1).toLowerCase()] ?? "";

/** Opens a show file, and older backups made by earlier versions. Media comes back as slices of the file. */
export async function readShowFile(file: Blob): Promise<{ showJson: string; media: Record<string, Blob>; layout: Layout | null }> {
  const bad = () => new Error(tn("Filen er ikke en StageCueShow-fil."));
  const view = async (from: number, to: number) => new DataView(await file.slice(from, to).arrayBuffer());
  const endFrom = Math.max(0, file.size - 65577); const e = await view(endFrom, file.size);
  let p = e.byteLength - 22;
  while (p >= 0 && e.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw bad();
  let count = e.getUint16(p + 10, true); let dirSize = e.getUint32(p + 12, true); let dirOffset = e.getUint32(p + 16, true);
  if (p >= 20 && e.getUint32(p - 20, true) === 0x07064b50) {
    const at = get64(e, p - 12); const z = await view(at, at + 56);
    if (z.byteLength < 56 || z.getUint32(0, true) !== 0x06064b50) throw bad();
    count = get64(z, 32); dirSize = get64(z, 40); dirOffset = get64(z, 48);
  }
  const d = await view(dirOffset, dirOffset + dirSize); const dec = new TextDecoder();
  const found: (Entry & { method: number; packed: number })[] = [];
  for (let i = 0, x = 0; i < count; i++) {
    if (x + 46 > d.byteLength || d.getUint32(x, true) !== 0x02014b50) throw bad();
    const method = d.getUint16(x + 10, true); const crc = d.getUint32(x + 16, true);
    let packed = d.getUint32(x + 20, true); let size = d.getUint32(x + 24, true); let offset = d.getUint32(x + 42, true);
    const n = d.getUint16(x + 28, true); const extra = d.getUint16(x + 30, true); const comment = d.getUint16(x + 32, true);
    const name = dec.decode(new Uint8Array(d.buffer, x + 46, n));
    for (let y = x + 46 + n; y + 4 <= x + 46 + n + extra; y += 4 + d.getUint16(y + 2, true)) {
      if (d.getUint16(y, true) !== 1) continue;
      let q = y + 4;
      if (size === BIG) { size = get64(d, q); q += 8; }
      if (packed === BIG) { packed = get64(d, q); q += 8; }
      if (offset === BIG) offset = get64(d, q);
    }
    found.push({ name, crc, size, offset, method, packed });
    x += 46 + n + extra + comment;
  }
  const body = async (f: (typeof found)[number]): Promise<Blob> => {
    const h = await view(f.offset, f.offset + 30);
    if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw bad();
    const start = f.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    const raw = file.slice(start, start + f.packed);
    if (f.method === 0) return raw;
    if (f.method === 8) return new Blob([inflateSync(new Uint8Array(await raw.arrayBuffer())) as BlobPart]);
    throw bad();
  };
  const show = found.find((f) => f.name === SHOW);
  if (!show) throw new Error(tn("Ugyldig backup: show.json mangler"));
  const media: Record<string, Blob> = {};
  for (const f of found) if (f.name.startsWith(MEDIA) && f.name.length > MEDIA.length) media[f.name.slice(MEDIA.length)] = await body(f);
  const rest = found.filter((f) => f !== show);
  const reusable = found[found.length - 1] === show && rest.every((f) => f.method === 0 && f.name.startsWith(MEDIA) && f.offset < show.offset);
  const layout = reusable ? { media: rest.map(({ name, crc, size, offset }) => ({ name, crc, size, offset })), tail: show.offset, size: file.size } : null;
  return { showJson: await (await body(show)).text(), media, layout };
}
