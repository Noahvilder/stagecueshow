/** Show storage. Always saved locally on this computer; cloud backup only when Pro cloud sync is switched on. Existing cloud shows can still be read when signed in. */
import { isOffline } from "@/lib/desktop";
import { tn } from "@/lib/show/appI18n";
import { supabase } from "@/integrations/supabase/client";

const KEY = "stagecue.localShows";
type Row = { id: string; name: string; data: unknown; updated_at: string };
const all = (): Row[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]") as Row[]; } catch { return []; } };
const put = (rows: Row[]) => localStorage.setItem(KEY, JSON.stringify(rows));
const upsertLocal = (r: Row) => { const rows = all(); const i = rows.findIndex((x) => x.id === r.id); if (i >= 0) rows[i] = r; else rows.push(r); put(rows); };
const SYNC = "stagecue.cloudSync";
export const cloudSyncOn = () => { try { return localStorage.getItem(SYNC) === "1"; } catch { return false; } };
export const setCloudSync = (on: boolean) => { if (on) localStorage.setItem(SYNC, "1"); else localStorage.removeItem(SYNC); };
/** Cloud can be read when online and signed in. */
async function useCloud(): Promise<boolean> {
  if (isOffline()) return false;
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

export type ShowRow = { id: string; name: string; updated_at: string; local: boolean; cloud: boolean | null; localNewer: boolean };
export type ShowFilter = "all" | "cloud" | "local";
export function filterShows(rows: ShowRow[], filter: ShowFilter): ShowRow[] {
  return rows.filter((r) => filter === "all" || (filter === "cloud" ? r.cloud === true : r.local));
}
export async function listShows(): Promise<ShowRow[]> {
  const local: ShowRow[] = all().map(({ id, name, updated_at }) => ({ id, name, updated_at, local: true, cloud: null, localNewer: false }));
  try {
    if (await useCloud()) {
    const { data, error } = await supabase.from("shows").select("id,name,updated_at").order("updated_at", { ascending: false });
    if (!error && data) {
      const ids = new Set(data.map((d) => d.id));
      const cloud: ShowRow[] = data.map((d) => {
        const copy = local.find((l) => l.id === d.id);
        const localNewer = !!copy && Date.parse(copy.updated_at) > Date.parse(d.updated_at);
        return { ...(localNewer && copy ? copy : d), local: !!copy, cloud: true, localNewer };
      });
      return [...cloud, ...local.filter((l) => !ids.has(l.id)).map((l) => ({ ...l, cloud: false }))].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    }
    }
  } catch {
    // An unavailable cloud must never be reported as a verified local-only show.
  }
  return local.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** Explicit one-show save to the cloud: creates the cloud copy or brings it up to date.
 * Never replaces a cloud copy that is newer than this device's, and never enables auto-sync. */
export async function pushShow(id: string): Promise<void> {
  const local = all().find((r) => r.id === id);
  if (!local) throw new Error(tn("Showet findes ikke på denne enhed."));
  if (!(await useCloud())) throw new Error(tn("Log ind og forbind til internettet for at gemme showet i skyen."));
  const kept = tn("Kopien på denne enhed er bevaret.");
  const cur = await supabase.from("shows").select("updated_at").eq("id", id).maybeSingle();
  if (cur.error) throw new Error(tn("Sky-kopien kunne ikke kontrolleres. {0}", kept));
  if (cur.data && Date.parse(cur.data.updated_at) > Date.parse(local.updated_at)) throw new Error(tn("Sky-kopien er nyere end kopien på denne enhed, så den blev ikke overskrevet. Åbn showet for at hente den nyeste version."));
  const { name, data, updated_at } = local;
  const res = cur.data
    ? await supabase.from("shows").update({ name, data: data as never, updated_at }).eq("id", id).select("updated_at")
    : await supabase.from("shows").insert(local as never).select("updated_at");
  const row = res.data?.[0];
  if (res.error || !row) throw new Error(tn("Showet kunne ikke gemmes i skyen. {0}", kept));
  // Adopt the cloud's timestamp, so an unchanged show is not later mistaken for an older copy.
  const now = all().find((r) => r.id === id);
  if (now && now.updated_at === updated_at) upsertLocal({ ...now, updated_at: row.updated_at });
}
/** Save the current editor state locally, then run the protected explicit cloud save.
 * This must not call saveShow first: automatic sync has no newer-cloud guard. */
export async function saveShowToCloud(id: string, name: string, data: unknown): Promise<void> {
  upsertLocal({ id, name, data, updated_at: new Date().toISOString() });
  await pushShow(id);
}
export async function loadShow(id: string): Promise<{ name: string; data: unknown } | null> {
  const local = all().find((x) => x.id === id);
  if (await useCloud()) {
    const { data } = await supabase.from("shows").select("name,data,updated_at").eq("id", id).maybeSingle();
    if (data && (!local || data.updated_at >= local.updated_at)) {
      upsertLocal({ id, name: data.name, data: data.data, updated_at: data.updated_at });
      return { name: data.name, data: data.data };
    }
  }
  return local ? { name: local.name, data: local.data } : null;
}
export async function saveShow(id: string, name: string, data: unknown): Promise<boolean> {
  const updated_at = new Date().toISOString();
  upsertLocal({ id, name, data, updated_at });
  if (!cloudSyncOn() || !(await useCloud())) return true;
  const { data: rows, error } = await supabase.from("shows").update({ name, data: data as never, updated_at }).eq("id", id).select("id");
  if (!error && rows?.length) return true;
  // Show made offline in the Windows app: create it in the cloud with the same id.
  if (!error) await supabase.from("shows").insert({ id, name, data: data as never });
  return true;
}
export async function createShow(name: string, data: unknown): Promise<string> {
  const id = crypto.randomUUID(); upsertLocal({ id, name, data, updated_at: new Date().toISOString() });
  if (cloudSyncOn() && (await useCloud())) await supabase.from("shows").insert({ id, name, data: data as never });
  return id;
}
export async function deleteShow(id: string) {
  put(all().filter((r) => r.id !== id));
  if (await useCloud()) await supabase.from("shows").delete().eq("id", id);
}
