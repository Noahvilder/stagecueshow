import { describe, expect, it } from "vitest";
import { emptyShow } from "./logic";
import { GUEST_SHOW_ID, GUEST_SHOW_KEY, loadGuestShow, saveGuestShow } from "./guestShow";
const storage = () => {
  const values = new Map<string, string>([["stagecue.localShows", "account shows"], ["stagecue.cloudSync", "1"]]);
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
};
describe("guest show isolation", () => {
  it("saves guest edits without touching account shows or cloud sync", () => {
    const store = storage();
    expect(saveGuestShow({ ...emptyShow(), name: "Guest rehearsal" }, store)).toBe(true);
    expect(loadGuestShow(store)?.name).toBe("Guest rehearsal");
    expect(JSON.parse(store.getItem(GUEST_SHOW_KEY) ?? "{}").id).toBe(GUEST_SHOW_ID);
    expect(store.values.get("stagecue.localShows")).toBe("account shows");
    expect(store.values.get("stagecue.cloudSync")).toBe("1");
  });
  it("does not expose another tab's guest show", () => {
    const first = storage(), second = storage();
    saveGuestShow(emptyShow(), first);
    expect(first.values.has(GUEST_SHOW_KEY)).toBe(true);
    expect(loadGuestShow(second)).toBeNull();
  });
  it("reports failed storage writes", () => {
    expect(saveGuestShow(emptyShow(), { getItem: () => null, setItem: () => { throw new Error("quota"); } })).toBe(false);
  });
});