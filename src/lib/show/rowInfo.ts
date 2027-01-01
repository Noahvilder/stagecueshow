/** Which details each cue type shows on its row in the cue list; a per-device view preference, never show data. */
export const ROW_PARTS = {
  audio: { file: "File name", volume: "Volume", loop: "Loop" },
  video: { file: "File name", mode: "Loop / play once" },
  image: { file: "File name", mode: "Duration" },
  midi: { port: "Port / patch", kind: "Message type", channel: "Channel (Ch)", number: "Note / CC number", value: "Value" },
  osc: { host: "Host and port", address: "Address", args: "Arguments" },
  fade: { target: "Target", level: "Level", time: "Fade time" },
  stop: { target: "Target", time: "Fade time" },
} as const;
export type RowType = keyof typeof ROW_PARTS;
/** Only hidden parts are stored (false); anything absent is shown. */
export type RowPrefs = Partial<Record<RowType, Record<string, boolean>>>;
const KEY = "stagecue.rowinfo";
export const loadRowPrefs = (): RowPrefs => {
  try { const j = JSON.parse(localStorage.getItem(KEY) || "{}"); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch { return {}; }
};
export const saveRowPrefs = (p: RowPrefs) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} };
export const rowOn = (p: RowPrefs, type: RowType, part: string) => p[type]?.[part] !== false;
export const toggleRow = (p: RowPrefs, type: RowType, part: string): RowPrefs => ({ ...p, [type]: { ...p[type], [part]: !rowOn(p, type, part) } });
/** Joins the parts the user kept, in the given order. */
export const rowText = (p: RowPrefs, type: RowType, parts: [string, string | false | null | undefined][], sep = " · ") =>
  parts.filter(([k, v]) => v && rowOn(p, type, k)).map(([, v]) => v).join(sep);
