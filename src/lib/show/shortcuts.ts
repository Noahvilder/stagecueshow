import type { CueType } from "./types";
import { loc, tn } from "@/lib/show/appI18n";
export type ShortcutAction = "go" | "panic" | "hardStop" | "next" | "prev" | "lock" | "help" | "mute" | "undo" | "redo" | "duplicate" | "save" | "saveAs" | "open" | "findReplace" | "shiftUp" | "shiftDown" | "helpOverview" | `add:${CueType}`;
export type ShortcutMap = Partial<Record<ShortcutAction, string>>;
export const SHORTCUT_LABEL: Record<ShortcutAction, string> = loc({
  go: "GO", panic: "Panic (fade ud)", hardStop: "Hårdt stop", next: "Standby ned", prev: "Standby op",
  lock: "Lås / lås op show", help: "Åbn genveje", mute: "Mute PA",
  undo: "Undo", redo: "Redo", duplicate: "Duplicate cue", save: "Save show", saveAs: "Save as…", open: "Open show…",
  findReplace: "Find & replace", shiftUp: "Move selected cue up", shiftDown: "Move selected cue down", helpOverview: "Show shortcut overview",
  "add:video": "Nyt video-cue", "add:image": "Nyt billed-cue",
  "add:audio": "Nyt lyd-cue", "add:midi": "Nyt MIDI-cue", "add:osc": "Nyt OSC-cue", "add:fade": "Nyt fade-cue", "add:stop": "Nyt stop-cue",
  "add:pause": "Nyt pause-cue", "add:wait": "Nyt vente-cue", "add:memo": "Nyt memo-cue", "add:group": "Nyt gruppe-cue", "add:dmx": "Nyt lys-cue",
});
export const DEFAULT_SHORTCUTS: ShortcutMap = {
  go: "Space", panic: "Escape", next: "ArrowDown", prev: "ArrowUp", lock: "Ctrl+KeyL", help: "Ctrl+KeyK",
  "add:audio": "KeyA", "add:midi": "KeyM", "add:fade": "KeyF", "add:memo": "KeyN",
  undo: "Ctrl+KeyZ", redo: "Ctrl+KeyY", duplicate: "Ctrl+KeyD", save: "Ctrl+KeyS", saveAs: "Ctrl+Shift+KeyS",
  open: "Ctrl+KeyO", findReplace: "Ctrl+KeyH", shiftUp: "Alt+ArrowUp", shiftDown: "Alt+ArrowDown", helpOverview: "Shift+Slash",
};
const KEY = "stagecue.shortcuts.v1";
export function comboOf(e: { code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }): string {
  return [(e.ctrlKey || e.metaKey) && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.code].filter(Boolean).join("+");
}
export function prettyCombo(c?: string): string {
  if (!c) return "—";
  return c.replace(/Key([A-Z])/, "$1").replace(/Digit(\d)/, "$1").replace("Space", tn("Mellemrum")).replace("Escape", "Esc").replace("ArrowDown", "↓").replace("ArrowUp", "↑");
}
export function findAction(map: ShortcutMap, combo: string): ShortcutAction | null {
  for (const [a, c] of Object.entries(map)) if (c === combo) return a as ShortcutAction;
  return null;
}
/** Assign combo to action, removing it from any other action. */
export function assign(map: ShortcutMap, action: ShortcutAction, combo: string | null): ShortcutMap {
  const out: ShortcutMap = {};
  for (const [a, c] of Object.entries(map)) if (c !== combo && a !== action) out[a as ShortcutAction] = c;
  if (combo) out[action] = combo;
  return out;
}
export function loadShortcuts(): ShortcutMap {
  try {
    const r = localStorage.getItem(KEY);
    if (!r) return { ...DEFAULT_SHORTCUTS };
    const saved: ShortcutMap = JSON.parse(r);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { ...DEFAULT_SHORTCUTS };
    const version = localStorage.getItem(`${KEY}.editing`);
    if (version === "1") return saved;
    const merged = { ...saved };
    for (const action of ["undo", "redo", "duplicate", "save", "saveAs", "open", "findReplace", "shiftUp", "shiftDown", "helpOverview"] as const) {
      const combo = DEFAULT_SHORTCUTS[action];
      if (!(action in merged) && combo && !findAction(merged, combo)) merged[action] = combo;
    }
    saveShortcuts(merged);
    return merged;
  } catch { return { ...DEFAULT_SHORTCUTS }; }
}
export function saveShortcuts(m: ShortcutMap) { localStorage.setItem(KEY, JSON.stringify(m)); localStorage.setItem(`${KEY}.editing`, "1"); }
