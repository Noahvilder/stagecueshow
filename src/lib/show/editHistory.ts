import { ensureNumbers } from "./logic";
import type { Show } from "./types";

export type EditHistory = { present: Show; past: Show[]; future: Show[] };
export type EditAction =
  | { type: "edit"; value: Show | ((show: Show) => Show) }
  | { type: "reset"; value: Show }
  | { type: "undo" }
  | { type: "redo" };
export const HISTORY_LIMIT = 100;
export function editHistory(show: Show): EditHistory {
  return { present: ensureNumbers(show), past: [], future: [] };
}
/** Only show data is restored; playback, selection and device settings are never replayed. */
export function reduceEdits(state: EditHistory, action: EditAction): EditHistory {
  if (action.type === "reset") return editHistory(action.value);
  if (action.type === "undo") {
    const present = state.past.at(-1);
    return present ? { present, past: state.past.slice(0, -1), future: [state.present, ...state.future] } : state;
  }
  if (action.type === "redo") {
    const present = state.future[0];
    return present ? { present, past: [...state.past, state.present].slice(-HISTORY_LIMIT), future: state.future.slice(1) } : state;
  }
  const present = ensureNumbers(typeof action.value === "function" ? action.value(state.present) : action.value);
  if (present === state.present || JSON.stringify(present) === JSON.stringify(state.present)) return state;
  return { present, past: [...state.past, state.present].slice(-HISTORY_LIMIT), future: [] };
}