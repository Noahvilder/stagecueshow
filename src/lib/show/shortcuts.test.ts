import { describe, expect, it } from "vitest";
import { assign, comboOf, findAction, DEFAULT_SHORTCUTS } from "./shortcuts";
describe("shortcuts", () => {
  it("single key creates cue", () => expect(findAction(DEFAULT_SHORTCUTS, "KeyA")).toBe("add:audio"));
  it("reassigning a key removes it from previous action", () => {
    const m = assign(DEFAULT_SHORTCUTS, "add:wait", "KeyA");
    expect(findAction(m, "KeyA")).toBe("add:wait");
    expect(m["add:audio"]).toBeUndefined();
  });
  it("combo includes modifiers", () => expect(comboOf({ code: "KeyL", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe("Ctrl+KeyL"));
  it("editing defaults use Ctrl+Z, Ctrl+Y and Ctrl+D and can be reassigned", () => {
    expect(findAction(DEFAULT_SHORTCUTS, "Ctrl+KeyZ")).toBe("undo");
    expect(findAction(DEFAULT_SHORTCUTS, "Ctrl+KeyY")).toBe("redo");
    expect(findAction(DEFAULT_SHORTCUTS, "Ctrl+KeyD")).toBe("duplicate");
    const changed = assign(DEFAULT_SHORTCUTS, "redo", "Ctrl+KeyR");
    expect(findAction(changed, "Ctrl+KeyY")).toBeNull();
    expect(findAction(changed, "Ctrl+KeyR")).toBe("redo");
  });
});
