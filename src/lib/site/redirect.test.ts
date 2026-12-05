import { describe, expect, it } from "vitest";
import { safeRedirect } from "./redirect";

describe("redirect after sign-in", () => {
  it("keeps paths on this site", () => {
    expect(safeRedirect("/hub")).toBe("/hub");
    expect(safeRedirect("/mobile/abc?x=1#top")).toBe("/mobile/abc?x=1#top");
  });
  it("drops anything that could lead to another site", () => {
    for (const bad of ["//evil.example", "/\\evil.example", "/\\/evil.example", "/\t/evil.example", "/\n/evil.example", "https://evil.example", "evil.example", "", 5, null, undefined]) {
      expect(safeRedirect(bad)).toBeUndefined();
    }
  });
});
