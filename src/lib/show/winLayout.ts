/** Start placement of the four always-open console windows, sized to the desk so none overlap. */
export type Rect = { x: number; y: number; w: number; h: number };
export type StartWin = "stage" | "transport" | "list" | "inspector";
const G = 12;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));

export function startLayout(deskW: number, deskH: number): Record<StartWin, Rect> {
  const W = Math.max(640, Math.floor(deskW));
  const H = Math.max(480, Math.floor(deskH));
  const wide = W >= 1180;
  const left = wide ? clamp(W * 0.3, 340, 560) : clamp(W * 0.42, 280, 520);
  const stageH = clamp((H - 3 * G) * 0.45, 200, 430);
  const stage = { x: G, y: G, w: left, h: stageH };
  const transport = { x: G, y: 2 * G + stageH, w: left, h: H - 3 * G - stageH };
  if (wide) {
    const right = clamp(W * 0.27, 340, 460);
    const mid = W - left - right - 4 * G;
    return { stage, transport, list: { x: 2 * G + left, y: G, w: mid, h: H - 2 * G }, inspector: { x: 3 * G + left + mid, y: G, w: right, h: H - 2 * G } };
  }
  const rw = W - left - 3 * G;
  const listH = Math.round((H - 3 * G) * 0.5);
  return { stage, transport, list: { x: 2 * G + left, y: G, w: rw, h: listH }, inspector: { x: 2 * G + left, y: 2 * G + listH, w: rw, h: H - 3 * G - listH } };
}
