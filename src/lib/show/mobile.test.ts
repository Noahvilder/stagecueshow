import { beforeEach, describe, expect, it } from "vitest";
import { autoHubMode, mobileTransportOn, setMobileTransport } from "./mobile";

describe("phone view", () => {
  beforeEach(() => localStorage.clear());

  it("is chosen automatically only on small screens that are not the Windows app", () => {
    expect(autoHubMode(false, true)).toBe("mobile");
    expect(autoHubMode(false, false)).toBe("pc");
    expect(autoHubMode(true, true)).toBe("pc");
    expect(autoHubMode(true, false)).toBe("pc");
  });

  it("shows GO/Stop until they are switched off in settings, and remembers the choice", () => {
    expect(mobileTransportOn()).toBe(true);
    setMobileTransport(false);
    expect(mobileTransportOn()).toBe(false);
    setMobileTransport(true);
    expect(mobileTransportOn()).toBe(true);
  });
});
