import { afterAll, describe, it, expect, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { collectFileIds, crc32, mediaType, readShowFile, sameMedia, showFileParts, showFileTail } from "./archive";

// The test browser's Blob cannot be read back; the real one (as in browsers) comes from Node.
vi.stubGlobal("Blob", NodeBlob);
afterAll(() => { vi.unstubAllGlobals(); });

const bytes = async (b: Blob) => Array.from(new Uint8Array(await b.arrayBuffer()));
const media = [{ id: "a1", blob: new Blob([new Uint8Array([1, 2, 3])]) }, { id: "v1", blob: new Blob([new Uint8Array([9, 8, 7, 6])]) }];
const show: any = { name: "X", songs: [{ id: "s", cues: [{ type: "audio", fileId: "a1" }, { type: "group", children: [{ type: "video", fileId: "v1" }] }] }] };

describe("the single show file", () => {
  it("finds every media file of the show", () => {
    expect(collectFileIds(show)).toEqual(["a1", "v1"]);
  });

  it("keeps show data, sound and video in one file and reads them back", async () => {
    const { parts, layout } = await showFileParts(JSON.stringify(show), media);
    const file = new Blob(parts as BlobPart[]);
    expect(file.size).toBe(layout.size);
    const out = await readShowFile(file);
    expect(JSON.parse(out.showJson).name).toBe("X");
    expect(await bytes(out.media["a1"]!)).toEqual([1, 2, 3]);
    expect(await bytes(out.media["v1"]!)).toEqual([9, 8, 7, 6]);
    expect(out.layout).toEqual(layout);
  });

  it("is a normal zip that earlier versions can open", async () => {
    const { parts } = await showFileParts(JSON.stringify(show), media);
    const files = unzipSync(new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer()));
    expect(JSON.parse(strFromU8(files["show.json"]!)).name).toBe("X");
    expect(Array.from(files["audio/v1"]!)).toEqual([9, 8, 7, 6]);
    expect(await crc32(new Blob([strToU8("123456789")]))).toBe(0xcbf43926);
  });

  it("opens backups made by earlier versions", async () => {
    const old = zipSync({ "show.json": strToU8(JSON.stringify(show)), "audio/a1": [new Uint8Array([1, 2, 3]), { level: 0 }], "audio/v1": [new Uint8Array(500).fill(7), { level: 6 }] });
    const out = await readShowFile(new Blob([old as BlobPart]));
    expect(JSON.parse(out.showJson).name).toBe("X");
    expect(await bytes(out.media["a1"]!)).toEqual([1, 2, 3]);
    expect((await bytes(out.media["v1"]!)).length).toBe(500);
    expect(out.layout).toBeNull();
  });

  it("replaces only the show data when the media is unchanged", async () => {
    const first = await showFileParts(JSON.stringify(show), media);
    const disk = new Uint8Array(await new Blob(first.parts as BlobPart[]).arrayBuffer());
    expect(sameMedia(first.layout, media)).toBe(true);
    const next = showFileTail(JSON.stringify({ ...show, name: "Et meget længere navn på showet" }), first.layout.media, first.layout.tail);
    const file = new Blob([disk.slice(0, first.layout.tail) as BlobPart, next.part as BlobPart]);
    expect(file.size).toBe(next.layout.size);
    const out = await readShowFile(file);
    expect(JSON.parse(out.showJson).name).toBe("Et meget længere navn på showet");
    expect(await bytes(out.media["v1"]!)).toEqual([9, 8, 7, 6]);
  });

  it("rewrites the whole file when media is added, removed or replaced", async () => {
    const { layout } = await showFileParts("{}", media);
    expect(sameMedia(layout, [media[0]!])).toBe(false);
    expect(sameMedia(layout, [...media, { id: "new", blob: new Blob(["x"]) }])).toBe(false);
    expect(sameMedia(layout, [media[0]!, { id: "v1", blob: new Blob(["longer video"]) }])).toBe(false);
  });

  it("refuses files that are not show files", async () => {
    await expect(readShowFile(new Blob(["hello, this is not a show"]))).rejects.toThrow();
    await expect(readShowFile(new Blob([zipSync({ "other.txt": strToU8("x") }) as BlobPart]))).rejects.toThrow();
  });

  it("gives video and images their type back", () => {
    expect(mediaType("Clip.MP4")).toBe("video/mp4");
    expect(mediaType("slide.png")).toBe("image/png");
    expect(mediaType("unknown")).toBe("");
  });
});
