import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  offline: false,
  session: vi.fn(),
  order: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  current: vi.fn(),
}));
vi.mock("@/lib/desktop", () => ({ isOffline: () => mocks.offline }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: mocks.session },
    from: () => ({
      select: () => ({ order: mocks.order, eq: () => ({ maybeSingle: mocks.current }) }),
      insert: (row: unknown) => ({ select: () => mocks.insert(row) }),
      update: (row: unknown) => ({ eq: () => ({ select: () => mocks.update(row) }) }),
    }),
  },
}));
import { filterShows, listShows, pushShow, saveShowToCloud, cloudSyncOn, setCloudSync } from "./localShows";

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

  const stored = () => JSON.parse(localStorage.getItem("stagecue.localShows") ?? "[]");

  it("creates the cloud copy once without enabling automatic cloud sync", async () => {
    mocks.current.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ data: [{ updated_at: newer }], error: null });
    await pushShow(local.id);
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith(local);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(cloudSyncOn()).toBe(false);
    expect(stored()).toEqual([local]);
  });

  it("updates an older cloud copy with the newer changes from this device", async () => {
    const cloudTime = "2026-12-06T10:00:01.000Z";
    mocks.current.mockResolvedValue({ data: { updated_at: old }, error: null });
    mocks.update.mockResolvedValue({ data: [{ updated_at: cloudTime }], error: null });
    await pushShow(local.id);
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ name: local.name, data: local.data, updated_at: newer });
    expect(mocks.insert).not.toHaveBeenCalled();
    // The device copy takes the cloud's timestamp, so saving again is not refused as "cloud is newer".
    expect(stored()).toEqual([{ ...local, updated_at: cloudTime }]);
  });

  it("never replaces a cloud copy that is newer than this device's", async () => {
    localStorage.setItem("stagecue.localShows", JSON.stringify([{ ...local, updated_at: old }]));
    mocks.current.mockResolvedValue({ data: { updated_at: newer }, error: null });
    await expect(pushShow(local.id)).rejects.toThrow("newer");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("writes nothing when the cloud copy cannot be checked", async () => {
    mocks.current.mockResolvedValue({ data: null, error: { code: "PGRST000" } });
    await expect(pushShow(local.id)).rejects.toThrow();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reports a failed save and keeps the copy on this device", async () => {
    mocks.current.mockResolvedValue({ data: null, error: null });
    mocks.insert.mockResolvedValue({ data: null, error: { code: "42501" } });
    await expect(pushShow(local.id)).rejects.toThrow("preserved");
    expect(stored()).toEqual([local]);
  });

  it("refuses to save to the cloud without a signed-in session", async () => {
    mocks.session.mockResolvedValue({ data: { session: null } });
    await expect(pushShow(local.id)).rejects.toThrow();
    expect(mocks.current).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("keeps the newer-cloud guard when the console saves while automatic sync is on", async () => {
    setCloudSync(true);
    mocks.current.mockResolvedValue({ data: { updated_at: "2099-01-01T00:00:00.000Z" }, error: null });
    await expect(saveShowToCloud(local.id, "Nyeste lokale navn", { songs: [] })).rejects.toThrow("newer");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(stored()[0]?.name).toBe("Nyeste lokale navn");
    expect(cloudSyncOn()).toBe(true);
  });
});
