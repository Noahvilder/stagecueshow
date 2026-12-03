import { createDemoShow } from "./demo";
import { putAudio } from "./audioStore";
import { parseShow } from "./logic";
import type { Show } from "./types";

type Store = Pick<Storage, "getItem" | "setItem">;
export const GUEST_SHOW_KEY = "stagecue.guestShow";
export const GUEST_SHOW_ID = "browser-demo";

/** Tab-local demo storage, isolated from account shows and cloud settings. */
export function loadGuestShow(store: Store = sessionStorage): Show | null {
  try { const raw = store.getItem(GUEST_SHOW_KEY); return raw ? parseShow(raw) : null; }
  catch { return null; }
}
export function saveGuestShow(show: Show, store: Store = sessionStorage): boolean {
  try { store.setItem(GUEST_SHOW_KEY, JSON.stringify({ ...show, id: GUEST_SHOW_ID })); return true; }
  catch { return false; }
}
let preparing: Promise<void> | null = null;
export async function prepareGuestShow(lang: string): Promise<void> {
  if (loadGuestShow()) return;
  if (!preparing) preparing = (async () => {
    const show = await createDemoShow(putAudio, lang);
    if (!saveGuestShow(show)) throw new Error("The browser could not save the demo.");
  })().finally(() => { preparing = null; });
  await preparing;
}