import type { ClickInfo, CueType, MidiMsg, MonitorViewSet, Show, MonitorProfile } from "./types";
import type { TxLog } from "./failover";

/** Snapshot the main computer sends to phones. */
export interface RemoteState {
  showName: string;
  monitorNextLabel?: string;
  monitors?: MonitorProfile[];
  midiPorts?: string[];
  standbyId: string | null;
  /** Cue that was last GO'd (what is playing now). */
  currentId?: string | null;
  /** Id of the last GO + how long ago it happened (ms) when sent. */
  goId?: number | null;
  goAgoMs?: number;
  running: string[];
  /** Recent GO/stop actions, replayed by a backup PC that follows this console. */
  tx?: TxLog;
  muted?: boolean;
  locked?: boolean;
  /** Speaker timer: seconds left when sent, and whether it is counting. */
  speaker?: { remaining: number; running: boolean } | null;
   songs: { id: string; name: string; cues: { id: string; name: string; type: CueType; color: string; notes: string; monitorNotes?: Record<string, string>; monitorView?: Record<string, MonitorViewSet>; text?: string; stikord?: string; hasAudio?: boolean; click?: ClickInfo }[] }[];
}
export type RemoteCmd =
  | { t: "go" }
  | { t: "panic" }
  | { t: "stopAll" }
  | { t: "step"; d: 1 | -1 }
  | { t: "standby"; id: string }
  | { t: "fire"; id: string }
  | { t: "stopCue"; id: string }
  | { t: "getAudio"; id: string }
  | { t: "setShow"; show: Show }
  | { t: "testMidi"; msg: MidiMsg }
  | { t: "mute"; on: boolean }
  | { t: "setMonitorNote"; cueId: string; monitor: string; text: string }
  | { t: "viewerRole"; monitor: string };
export type HostMsg =
  | { t: "state"; s: RemoteState }
  | { t: "audio"; id: string; mime: string; buf: ArrayBuffer | null }
  | { t: "denied" };

export const PEER_PREFIX = "stagecue-ctl-";
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** 12-char code from a cryptographic RNG (~59 bits) – infeasible to guess. */
export const makeCode = () => {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
};
export const normCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
export const isValidCode = (c: string) => /^[A-HJKMNP-Z2-9]{12}$/.test(c);
