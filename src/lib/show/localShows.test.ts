import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  offline: false,
  session: vi.fn(),
  order: vi.fn(),
  insert: vi.fn(),
  single: vi.fn(),
}));
vi.mock("@/lib/desktop", () => ({ isOffline: () => mocks.offline }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: mocks.session },
    from: () => ({ select: () => ({ order: mocks.order }), insert: mocks.insert }),
  },
}));
import { filterShows, listShows, uploadShow, cloudSyncOn } from "./localShows";

const old = "2026-12-01T10:00:00.000Z";
const newer = "2026-12-06T10:00:00.000Z";
const local = { id: "local-show", name: "Telefonshow", data: { songs: [] }, updated_at: newer };

describe("verified show storage status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("stagecue.localShows", JSON.stringify([local]));
    mocks.offline = false;
    mocks.session.mockResolvedValue({ data: { session: {} } });
    mocks.order.mockResolvedValue({ data: [], error: null });
    mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
    mocks.single.mockResolvedValue({ data: { id: local.id }, error: null });
  });

  it("marks a show local-only only after a successful cloud read", async () => {
    expect(await listShows()).toEqual([{ id: local.id, name: local.name, updated_at: newer, local: true, cloud: false, localNewer: false }]);
  });

  it("reports cloud-only shows and retains newer local edits without claiming synchronization", async () => {
    mocks.order.mockResolvedValue({ data: [
      { id: local.id, name: "Ældre navn", updated_at: old },
      { id: "cloud-show", name: "Skyshow", updated_at: old },
    ], error: null });
    const rows = await listShows();
    expect(rows.find((r) => r.id === local.id)).toEqual({ id: local.id, name: local.name, updated_at: newer, local: true, cloud: true, localNewer: true });
    expect(rows.find((r) => r.id === "cloud-show")).toMatchObject({ local: false, cloud: true, localNewer: false });
    expect(filterShows(rows, "cloud")).toHaveLength(2);
    expect(filterShows(rows, "local").map((r) => r.id)).toEqual([local.id]);
  });

  it("keeps cloud status unknown on a failed cloud read", async () => {
    mocks.order.mockResolvedValue({ data: null, error: { message: "Network" } });
    expect((await listShows())[0]?.cloud).toBeNull();
    mocks.order.mockRejectedValue(new Error("Offline"));
    expect(filterShows(await listShows(), "cloud")).toEqual([]);
  });

  it("does not query cloud in offline mode", async () => {
    mocks.offline = true;
    expect((await listShows())[0]?.cloud).toBeNull();
    expect(mocks.order).not.toHaveBeenCalled();
  });

  it("uploads the stored show once without enabling automatic cloud sync", async () => {
    await uploadShow(local.id);
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith(local);
    expect(cloudSyncOn()).toBe(false);
    expect(JSON.parse(localStorage.getItem("stagecue.localShows") ?? "[]")).toEqual([local]);
  });

  it("reports failed uploads and never removes the local copy", async () => {
    mocks.single.mockResolvedValue({ data: null, error: { code: "42501" } });
    await expect(uploadShow(local.id)).rejects.toThrow();
    expect(JSON.parse(localStorage.getItem("stagecue.localShows") ?? "[]")).toEqual([local]);
  });

  it("refuses duplicate cloud copies instead of overwriting them", async () => {
    mocks.single.mockResolvedValue({ data: null, error: { code: "23505" } });
    await expect(uploadShow(local.id)).rejects.toThrow();
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("refuses upload without a signed-in session", async () => {
    mocks.session.mockResolvedValue({ data: { session: null } });
    await expect(uploadShow(local.id)).rejects.toThrow();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});