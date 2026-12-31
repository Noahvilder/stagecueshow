import { expect, it } from "vitest";
import { emptyShow, newCue } from "./logic";
import { editHistory, reduceEdits } from "./editHistory";
import { duplicateCue } from "./duplicateCue";

it("undo restores edits, redo reapplies them, and a new edit clears redo", () => {
  const start = editHistory(emptyShow());
  const edited = reduceEdits(start, { type: "edit", value: { ...start.present, name: "Concert" } });
  const undone = reduceEdits(edited, { type: "undo" });
  expect(undone.present).toEqual(start.present);
  expect(reduceEdits(undone, { type: "redo" }).present.name).toBe("Concert");
  expect(reduceEdits(undone, { type: "edit", value: { ...undone.present, name: "Rehearsal" } }).future).toEqual([]);
});

it("opening a show clears history", () => {
  const start = editHistory(emptyShow());
  const edited = reduceEdits(start, { type: "edit", value: { ...start.present, name: "Concert" } });
  const opened = reduceEdits(edited, { type: "reset", value: emptyShow() });
  expect(reduceEdits(opened, { type: "undo" })).toBe(opened);
});

it("duplicates a group below itself with fresh identities and remapped internal targets", () => {
  const audio = { ...newCue("audio"), fileId: "shared-media" };
  const stop = { ...newCue("stop"), target: audio.id };
  const group = { ...newCue("group"), type: "group" as const, children: [audio, stop], number: "10" };
  const show = { ...emptyShow(), songs: [{ id: "scene", name: "Scene", cues: [group] }] };
  const result = duplicateCue(show, group.id)!;
  const cues = result.show.songs[0]!.cues;
  const copy = cues[1]!;
  expect(cues[0]!.number).toBe("10");
  expect(copy.number).not.toBe("10");
  expect(copy.id).not.toBe(group.id);
  if (copy.type !== "group") throw new Error("Expected group");
  expect(copy.children[0]!.id).not.toBe(audio.id);
  expect(copy.children[0]).toMatchObject({ fileId: "shared-media" });
  expect(copy.children[1]).toMatchObject({ target: copy.children[0]!.id });
  expect(group.children[1]!.id).toBe(stop.id);
});