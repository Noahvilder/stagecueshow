import { describe, expect, it } from "vitest";
import { yearlySavingPercent } from "./pricing";

describe("annual savings compared with twelve monthly payments", () => {
  it("uses the displayed Danish prices, not a fixed 17% claim", () => {
    expect(yearlySavingPercent("dkk")).toBe(26);
  });
  it("uses the displayed dollar and euro prices", () => {
    expect(yearlySavingPercent("usd")).toBe(34);
    expect(yearlySavingPercent("eur")).toBe(34);
  });
});
