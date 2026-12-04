import { afterEach, describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";
import { newCue, emptyShow, parseShow } from "./logic";
import { visualDuration, VisualOutput } from "./visual";
import { audioRefs, diskNames, isMediaFile, matchFiles } from "./projectFolder";
import { collectFileIds, packArchive, unpackArchive } from "./archive";
import { preflight } from "./preflight";
import { guidedCueError } from "./workspace";
import type { Show, VisualCue } from "./types";

const image = (patch: Partial<VisualCue> = {}): VisualCue => ({ ...newCue("image"), ...patch } as VisualCue);
const video = (patch: Partial<VisualCue> = {}): VisualCue => ({ ...newCue("video"), ...patch } as VisualCue);
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe("visual media rules", () => {
  it("holds an image indefinitely at zero, and honours a five-second duration", () => {
    expect(visualDuration(image())).toBe(Infinity);
    expect(visualDuration(image({ duration: 5 }))).toBe(5);
  });
  it("uses the video's measured duration unless loop is selected", () => {
    expect(visualDuration(video(), 12.5)).toBe(12.5);
    expect(visualDuration(video({ loop: true }), 12.5)).toBe(Infinity);
  });
  it("starts visuals muted and never carries a default file into new cues", () => {
    expect(video().muted).toBe(true);
    const cue = newCue("video", { video: { fileId: "old", fileName: "old.mp4", fadeIn: 2 } });
    expect(cue.type === "video" && cue.fileId).toBe(null);
    expect(cue.type === "video" && cue.fadeIn).toBe(2);
  });
  it("rejects missing visual files in the wizard and pre-flight", () => {
    const cue = image(); const show = emptyShow();
    show.songs = [{ id: "scene", name: "Scene", cues: [cue, video({ fileId: "lost" })] }];
    expect(guidedCueError(cue)).not.toBeNull();
    expect(guidedCueError(cue, true)).toBeNull();
    expect(preflight(show, ["lost"]).map((issue) => issue.code)).toEqual(["noFile", "fileMissing"]);
  });
  it("backs up and relinks grouped audio, video, images and soundboard pads together", () => {
    const show: Show = { ...emptyShow(), songs: [{ id: "scene", name: "Scene", cues: [{ ...newCue("group"), children: [
      { ...newCue("audio"), fileId: "audio", fileName: "intro.opus" },
      video({ fileId: "video", fileName: "clip.mp4" }), image({ fileId: "image", fileName: "slide.png" }),
    ] } as Show["songs"][number]["cues"][number]] }], cart: [{ ...newCue("audio"), fileId: "pad", fileName: "pad.wav" } as NonNullable<Show["cart"]>[number]] };
    const bytes = { audio: new Uint8Array([1]), video: new Uint8Array([2, 3]), image: new Uint8Array([4]), pad: new Uint8Array([5]) };
    const out = unpackArchive(packArchive(show, bytes));
    const restored = parseShow(out.showJson);
    expect(collectFileIds(restored)).toEqual(["audio", "video", "image", "pad"]);
    expect(out.audio["video"]).toEqual(bytes.video);
    expect(out.audio["pad"]).toEqual(bytes.pad);
    const names = diskNames(audioRefs(restored));
    const files = Object.values(names).map((name) => ({ name }));
    expect(Object.keys(matchFiles(audioRefs(restored), files, names))).toEqual(["audio", "video", "image", "pad"]);
    expect(files.every((file) => isMediaFile(file.name))).toBe(true);
  });
  it("does not open a window implicitly when a visual cue fires", async () => {
    const open = vi.spyOn(window, "open");
    await expect(new VisualOutput().play(video({ fileId: "v" }), "")).rejects.toThrow();
    expect(open).not.toHaveBeenCalled();
  });
  it("does not auto-follow after a failed visual output", async () => {
    const engine = new Engine();
    vi.spyOn(engine.visual, "play").mockRejectedValue(new Error("display closed"));
    const execute = vi.spyOn(engine, "execute");
    engine.go([image({ follow: "withStart" }), newCue("memo")], 0);
    await vi.waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(execute).toHaveBeenCalledTimes(1);
  });
  it("panic prevents auto-follow when a visual load completes later", async () => {
    const engine = new Engine(); let finish: (() => void) | undefined;
    vi.spyOn(engine.visual, "play").mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    const execute = vi.spyOn(engine, "execute");
    engine.go([image({ follow: "withStart" }), newCue("memo")], 0);
    engine.panic(0); finish?.();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
describe("two display windows", () => {
  it("sends a cue to the display it names, and to display 1 when it names none", async () => {
    const engine = new Engine();
    const one = vi.spyOn(engine.visuals[0], "play").mockResolvedValue();
    const two = vi.spyOn(engine.visuals[1], "play").mockResolvedValue();
    await engine.execute(image({ fileId: "a" }));
    await engine.execute(image({ fileId: "b", screen: 2 }));
    expect(one.mock.calls.map(([cue]) => cue.fileId)).toEqual(["a"]);
    expect(two.mock.calls.map(([cue]) => cue.fileId)).toEqual(["b"]);
  });
  it("opens only the display asked for, each in its own window", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const engine = new Engine();
    expect(() => engine.openVisual(2)).toThrow();
    expect(open.mock.calls.map((call) => call[1])).toEqual(["stagecueshow-projection-2"]);
  });
  it("stop all and panic clear both displays", () => {
    const engine = new Engine();
    const stops = engine.visuals.map((v) => vi.spyOn(v, "stop"));
    engine.panic(0);
    expect(stops.map((s) => s.mock.calls[0])).toEqual([["all", 0], ["all", 0]]);
  });
});
