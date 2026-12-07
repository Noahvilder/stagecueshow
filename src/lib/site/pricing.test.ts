import { describe, expect, it } from "vitest";
import { yearlySavingPercent } from "./pricing";

describe("annual savings compared with twelve monthly payments", () => {
  it("uses the Danish displayed prices, not a fixed 17% claim", () => {
    expect(yearlySavingPercent("da")).toBe(26);
  });
  it("handles decimal dots and commas for dollars and euros", () => {
    for (const lang of ["en", "de", "fr", "es"] as const) expect(yearlySavingPercent(lang)).toBe(34);
  });
  it("handles Scandinavian prices without a decimal separator", () => {
    for (const lang of ["sv", "no"] as const) expect(yearlySavingPercent(lang)).toBe(31);
  });
});