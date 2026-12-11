import { describe, it, expect } from "vitest";
import { gridCols, DEFAULT_VIEW, loadView, saveView } from "./view";
describe("cue list columns", () => {
  it("all on", () => expect(gridCols(DEFAULT_VIEW)).toBe("16px_28px_44px_1fr_auto_auto"));
  it("hidden columns are removed", () => expect(gridCols({ ...DEFAULT_VIEW, handle: false, number: false, type: false, follow: false })).toBe("28px_1fr"));
  it("remembers whether move buttons are enabled on this device", () => {
    saveView({ ...DEFAULT_VIEW, move: false });
    expect(loadView().move).toBe(false);
    saveView({ ...DEFAULT_VIEW, move: true });
    expect(loadView().move).toBe(true);
    localStorage.removeItem("stagecue.view");
  });
});
