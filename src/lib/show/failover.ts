/** Tracking backup: the master publishes its transport actions, the backup PC replays them. */

export interface TxEvent { n: number; k: "go" | "fire" | "panic" | "stopCue"; id?: string; fade?: number }
/** `epoch` changes when the master restarts, so old sequence numbers are never mistaken for new ones. */
export interface TxLog { epoch: number; ev: TxEvent[] }

export const TX_KEEP = 16;
/** Seconds without a signal before the master counts as lost. */
export const MASTER_TIMEOUT_MS = 4000;

export function pushTx(log: TxLog, e: Omit<TxEvent, "n">): TxLog {
  const n = (log.ev[log.ev.length - 1]?.n ?? 0) + 1;
  return { epoch: log.epoch, ev: [...log.ev, { ...e, n }].slice(-TX_KEEP) };
}

export interface TxCursor { epoch: number; n: number }

/** Events the backup has not replayed yet. The first contact, and a restarted master, replay nothing:
 * a backup that joins mid-show must not fire cues that happened before it was listening. */
export function newTx(log: TxLog | undefined, seen: TxCursor | null): { run: TxEvent[]; seen: TxCursor | null } {
  if (!log) return { run: [], seen };
  const last = log.ev[log.ev.length - 1]?.n ?? 0;
  if (!seen || seen.epoch !== log.epoch) return { run: [], seen: { epoch: log.epoch, n: last } };
  return { run: log.ev.filter((e) => e.n > seen.n), seen: { epoch: log.epoch, n: Math.max(seen.n, last) } };
}

export const masterLost = (lastHeard: number, now: number) => lastHeard > 0 && now - lastHeard > MASTER_TIMEOUT_MS;

export type LinkStatus = "off" | "connecting" | "live" | "lost";
/** One connection to the master: unused, never heard yet, delivering, or silent for too long. */
export const linkStatus = (enabled: boolean, lastHeard: number, now: number): LinkStatus =>
  !enabled ? "off" : lastHeard <= 0 ? "connecting" : masterLost(lastHeard, now) ? "lost" : "live";

/** Take over without the operator only when it was asked for, and only after the master was actually heard. */
export const shouldTakeOver = (auto: boolean, lastHeard: number, now: number) => auto && masterLost(lastHeard, now);

/** "192.168.1.20", "192.168.1.20:4850" or the monitor link → WebSocket address of the master, or null. */
export function masterWsUrl(input: string, port = 4850): string | null {
  const m = input.trim().replace(/^(https?|wss?):\/\//i, "").replace(/\/.*$/, "").match(/^([a-z0-9.-]+)(?::(\d{1,5}))?$/i);
  if (!m || !m[1]) return null;
  const p = m[2] ? Number(m[2]) : port;
  return p >= 1 && p <= 65535 ? `ws://${m[1]}:${p}/ws` : null;
}
