import { describe, expect, it } from "vitest";
import { emptyShow, ensureNumbers, flatten, insertCue, moveCue, moveSong, newCue, parseShow, renumberAll, shiftCue } from "./logic";
import { numberOrderIssues, numberOrderKey, preflight } from "./preflight";
import type { Cue, Show } from "./types";

const cue = (id: string, number?: string): Cue => ({ ...newCue("memo"), id, name: id, ...(number ? { number } : {}) });
const show = (...cues: Cue[]): Show => ({ ...emptyShow(), songs: [{ id: "s1", name: "A", cues }] });
const numbers = (s: Show) => Object.fromEntries(flatten(s).map((c) => [c.id, c.number]));

describe("fixed cue numbers", () => {
  it("freezes legacy displayed numbers before the first move", () => {
    const s = show(cue("a"), cue("b"), cue("c", "12.5"));
    expect(numbers(shiftCue(s, "b", -1))).toEqual({ b: "2", a: "1", c: "12.5" });
    expect(numbers(moveCue(s, "b", "s1", "a"))).toEqual({ b: "2", a: "1", c: "12.5" });
    expect(numbers(s)).toEqual({ a: undefined, b: undefined, c: "12.5" });
  });
  it("freezes numbers when reopening a legacy show, including phone imports", () => {
    const s = parseShow(JSON.stringify(show(cue("a"), cue("b"))));
    expect(numbers(s)).toEqual({ a: "1", b: "2" });
    expect(numbers(ensureNumbers(shiftCue(s, "b", -1)))).toEqual({ b: "2", a: "1" });
  });
  it("preserves numbers across song moves and drag-and-drop between songs", () => {
    const s = ensureNumbers({ ...show(cue("a")), songs: [{ id: "s1", name: "A", cues: [cue("a")] }, { id: "s2", name: "B", cues: [cue("b")] }] });
    expect(numbers(moveSong(s, "s2", "s1"))).toEqual({ b: "2", a: "1" });
    expect(numbers(moveCue(s, "a", "s2", null))).toEqual({ b: "2", a: "1" });
  });
  it("numbers an inserted cue without changing existing numbers", () => {
    const s = insertCue(show(cue("a"), cue("b")), cue("new"), "a", null);
    expect(numbers(s)).toEqual({ a: "1", new: "1.5", b: "2" });
    expect(numbers(shiftCue(s, "new", 1))).toEqual({ a: "1", b: "2", new: "1.5" });
  });
  it("only renumbers existing cues on explicit repair", () => {
    const s = ensureNumbers(show(cue("a", "4"), cue("b", "2")));
    expect(numbers(ensureNumbers(s))).toEqual({ a: "4", b: "2" });
    expect(numbers(renumberAll(s))).toEqual({ a: "1", b: "2" });
    expect(numberOrderIssues(renumberAll(s))).toEqual([]);
  });
});

describe("preflight cue order", () => {
  it("warns for a falling number without changing it", () => {
    const s = show(cue("a", "4"), cue("b", "2"), cue("c", "5"));
    expect(preflight(s, []).map((x) => [x.code, x.cueId])).toEqual([["numberOrder", "a"]]);
    expect(numbers(s)).toEqual({ a: "4", b: "2", c: "5" });
  });
  it("remembers intentional order across reopening, but not a changed pair", () => {
    const a = cue("a", "4"), b = cue("b", "2");
    const accepted = { ...a, orderOk: numberOrderKey(a, b) };
    expect(numberOrderIssues(parseShow(JSON.stringify(show(accepted, b))))).toEqual([]);
    expect(numberOrderIssues(show(accepted, cue("other", "2")))).toHaveLength(1);
    expect(numberOrderIssues(show({ ...accepted, number: "5" }, b))).toHaveLength(1);
    expect(numberOrderIssues(show(accepted, { ...b, number: "3" }))).toHaveLength(1);
  });
  it("offers a single-cue fix when it fits between neighbours", () => {
    const s = show(cue("a", "1"), cue("b", "4"), cue("c", "2"), cue("d", "5"));
    const fix = numberOrderIssues(s)[0]?.fix;
    expect(fix).toEqual({ id: "b", name: "b", number: "1.5" });
    const repaired = { ...s, songs: s.songs.map((sg) => ({ ...sg, cues: sg.cues.map((c) => c.id === fix?.id ? { ...c, number: fix.number } : c) })) };
    expect(numberOrderIssues(repaired)).toEqual([]);
  });
  it("checks boundaries between songs and numeric decimals, not text labels", () => {
    const s = { ...show(), songs: [{ id: "s1", name: "A", cues: [cue("a", "2.5")] }, { id: "s2", name: "B", cues: [cue("label", "Scene A"), cue("b", "1,5")] }] };
    expect(numberOrderIssues(s).map((x) => [x.cue.id, x.next.id])).toEqual([["a", "b"]]);
  });
});