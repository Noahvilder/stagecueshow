/** Lamps (fixtures): a lamp type says what each channel does, a patched lamp puts it on a start address. Cues keep storing plain channel levels. */
import type { Fixture, FixtureKind, FixtureProfile, Show } from "./types";
import { loc } from "@/lib/show/appI18n";
import { activeDmxAddress, dmxSplit } from "./dmx";

type Dmx = Show["dmx"];
const ch = (...kinds: FixtureKind[]) => kinds.map((kind) => ({ name: "", kind }));

/** Generic lamp types that fit most simple lamps; ids start with "gen:" and are never stored in the show. */
export const BUILTIN_PROFILES: FixtureProfile[] = loc([
  { id: "gen:dimmer", name: "Dæmper", channels: ch("dimmer") },
  { id: "gen:rgb", name: "RGB", channels: ch("red", "green", "blue") },
  { id: "gen:rgbw", name: "RGBW", channels: ch("red", "green", "blue", "white") },
  { id: "gen:rgba", name: "RGBA", channels: ch("red", "green", "blue", "amber") },
  { id: "gen:rgbawuv", name: "RGBAW + UV", channels: ch("red", "green", "blue", "amber", "white", "uv") },
  { id: "gen:drgb", name: "Dæmper + RGB", channels: ch("dimmer", "red", "green", "blue") },
  { id: "gen:drgbw", name: "Dæmper + RGBW", channels: ch("dimmer", "red", "green", "blue", "white") },
  { id: "gen:drgbs", name: "Dæmper + RGB + strobe", channels: ch("dimmer", "red", "green", "blue", "strobe") },
], ["name"]);

export const KIND_LABEL: Record<FixtureKind, string> = loc({
  dimmer: "Dæmper", red: "Rød", green: "Grøn", blue: "Blå", white: "Hvid", amber: "Amber", uv: "UV", strobe: "Strobe", pan: "Pan", tilt: "Tilt", other: "Kanal",
});

const KINDS = new Set<string>(["dimmer", "red", "green", "blue", "white", "amber", "uv", "strobe", "pan", "tilt", "other"]);
export const MAX_PROFILE_CHANNELS = 64;

/** What a channel does, judged from its name (Danish, English and German words). Fine/16-bit channels are left alone. */
export function guessKind(name: string): FixtureKind {
  const n = name.trim().toLowerCase();
  if (/fine|16.?bit|lsb|speed|hastighed|macro|makro|program/.test(n)) return "other";
  if (/^r$|\bred\b|rød|\brot\b/.test(n)) return "red";
  if (/^g$|green|grøn|grün/.test(n)) return "green";
  if (/^b$|blue|blå|blau/.test(n)) return "blue";
  if (/^w$|white|hvid|weiß|weiss/.test(n)) return "white";
  if (/^a$|amber/.test(n)) return "amber";
  if (/^uv$|ultra ?violet|\buv\b/.test(n)) return "uv";
  if (/strob|shutter|blink/.test(n)) return "strobe";
  if (/\bpan\b/.test(n)) return "pan";
  if (/\btilt\b/.test(n)) return "tilt";
  if (/dim|intens|master|dæmp|styrke|helligkeit/.test(n)) return "dimmer";
  return "other";
}

const clean = (s: unknown, max = 60) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** One channel per line (or comma); the kind is read from the name. */
export function parseProfileText(text: string): FixtureProfile["channels"] {
  return text.split(/[\n,;]+/).map((l) => clean(l, 40)).filter(Boolean).slice(0, MAX_PROFILE_CHANNELS).map((name) => ({ name, kind: guessKind(name) }));
}

/** Built-in types followed by the show's own. */
export function allProfiles(dmx: Dmx): FixtureProfile[] {
  const own = Array.isArray(dmx?.profiles) ? dmx.profiles.filter((p) => p && typeof p.id === "string" && Array.isArray(p.channels) && p.channels.length > 0) : [];
  return [...BUILTIN_PROFILES, ...own];
}

export interface PatchedChannel { addr: number; kind: FixtureKind; name: string }
export interface PatchedFixture { fixture: Fixture; profile: FixtureProfile; channels: PatchedChannel[] }

/** Every lamp with its type and the absolute address of each channel; lamps whose type is gone are left out. */
export function resolveFixtures(dmx: Dmx): PatchedFixture[] {
  if (!Array.isArray(dmx?.fixtures)) return [];
  const profiles = new Map(allProfiles(dmx).map((p) => [p.id, p]));
  const out: PatchedFixture[] = [];
  for (const fixture of dmx.fixtures) {
    const profile = fixture && profiles.get(fixture.profileId);
    if (!profile || !Number.isInteger(fixture.address)) continue;
    out.push({ fixture, profile, channels: profile.channels.map((c, i) => ({ addr: fixture.address + i, kind: KINDS.has(c.kind) ? c.kind : "other", name: c.name || KIND_LABEL[KINDS.has(c.kind) ? c.kind : "other"] })) });
  }
  return out;
}

/** Channel names for the whole rig: "Front venstre · Rød" from the lamps, with names typed for a single channel on top. */
export function dmxNames(dmx: Dmx): Record<number, string> {
  const names: Record<number, string> = {};
  for (const f of resolveFixtures(dmx)) for (const c of f.channels) names[c.addr] = f.channels.length > 1 ? `${f.fixture.name} · ${c.name}` : f.fixture.name;
  return { ...names, ...dmx?.names };
}

export type FixtureIssue = { id: string; name: string; code: "range" | "overlap" };

/** Lamps that reach outside their universe (or the universes in use), and lamps that share a channel with an earlier lamp. */
export function fixtureIssues(dmx: Dmx): FixtureIssue[] {
  const out: FixtureIssue[] = [];
  const taken = new Set<number>();
  for (const f of resolveFixtures(dmx)) {
    const first = f.fixture.address, last = first + f.channels.length - 1;
    if (!activeDmxAddress(first, dmx) || !activeDmxAddress(last, dmx) || dmxSplit(first).u !== dmxSplit(last).u) out.push({ id: f.fixture.id, name: f.fixture.name, code: "range" });
    else if (f.channels.some((c) => taken.has(c.addr))) out.push({ id: f.fixture.id, name: f.fixture.name, code: "overlap" });
    for (const c of f.channels) taken.add(c.addr);
  }
  return out;
}

/** First address in universe `u` where `size` channels in a row are free, or null when the universe is full. */
export function nextFreeAddress(dmx: Dmx, u: number, size: number): number | null {
  const taken = new Set(resolveFixtures(dmx).flatMap((f) => f.channels.map((c) => c.addr)));
  const base = (u - 1) * 512;
  for (let c = 1; c + size - 1 <= 512; c++) {
    let free = true;
    for (let i = 0; i < size; i++) if (taken.has(base + c + i)) { free = false; c += i; break; }
    if (free) return base + c;
  }
  return null;
}

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
const colorChannels = (f: PatchedFixture) => {
  const at = (k: FixtureKind) => f.channels.find((c) => c.kind === k);
  const r = at("red"), g = at("green"), b = at("blue");
  return r && g && b ? { r, g, b } : null;
};

/** "#rrggbb" of a lamp with red, green and blue channels; null for lamps without colour mixing. */
export function fixtureColor(f: PatchedFixture, get: (addr: number) => number): string | null {
  const c = colorChannels(f);
  return c ? `#${hex2(get(c.r.addr))}${hex2(get(c.g.addr))}${hex2(get(c.b.addr))}` : null;
}

/** Levels that give the lamp this "#rrggbb" colour; its other channels are not touched. */
export function colorLevels(f: PatchedFixture, hex: string): Map<number, number> {
  const c = colorChannels(f), m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!c || !m) return new Map();
  return new Map([[c.r.addr, parseInt(m[1]!, 16)], [c.g.addr, parseInt(m[2]!, 16)], [c.b.addr, parseInt(m[3]!, 16)]]);
}

const LIGHT: FixtureKind[] = ["dimmer", "red", "green", "blue", "white"];
/** "Fuld": dimmer and the white-making colours to 100 %. "Sluk" (on = false): every channel of the lamp to 0. */
export function fixtureLevels(f: PatchedFixture, on: boolean): Map<number, number> {
  return new Map(f.channels.filter((c) => !on || LIGHT.includes(c.kind)).map((c) => [c.addr, on ? 255 : 0]));
}

const OFL_KIND: Record<string, FixtureKind> = { Intensity: "dimmer", Pan: "pan", Tilt: "tilt", ShutterStrobe: "strobe" };
const colorKind = (color: string): FixtureKind | null => {
  const c = color.toLowerCase();
  return c === "red" ? "red" : c === "green" ? "green" : c === "blue" ? "blue" : c.includes("white") ? "white" : c === "amber" ? "amber" : c === "uv" ? "uv" : null;
};

function fromOfl(doc: Record<string, unknown>, fallbackName: string): FixtureProfile[] {
  const avail = (doc["availableChannels"] ?? {}) as Record<string, { capability?: { type?: string; color?: string }; capabilities?: { type?: string; color?: string }[] }>;
  const model = clean(doc["name"]) || fallbackName;
  const out: FixtureProfile[] = [];
  for (const mode of (doc["modes"] as { name?: string; shortName?: string; channels?: unknown[] }[])) {
    const list = Array.isArray(mode?.channels) ? mode.channels : [];
    if (!list.length || list.length > MAX_PROFILE_CHANNELS || list.some((c) => c !== null && typeof c !== "string")) continue;
    out.push({ id: "", name: clean(`${model} – ${clean(mode.name) || `${list.length} ch`}`), channels: list.map((c) => {
      if (c === null) return { name: "–", kind: "other" as const };
      const name = clean(c, 40), def = avail[name];
      const cap = def?.capability ?? (def?.capabilities?.length === 1 ? def.capabilities[0] : undefined);
      const kind = !def ? "other" : cap?.type === "ColorIntensity" ? colorKind(cap.color ?? "") ?? guessKind(name) : (cap?.type && OFL_KIND[cap.type]) || (cap ? "other" : guessKind(name));
      return { name, kind };
    }) });
  }
  return out;
}

function qxfKind(el: Element): FixtureKind {
  const preset = el.getAttribute("Preset") ?? "";
  if (preset) {
    if (/Fine/.test(preset)) return "other";
    const m = /^Intensity(Red|Green|Blue|White|Amber|UV)$/.exec(preset);
    if (m) return m[1]!.toLowerCase() as FixtureKind;
    if (/^Intensity(Master)?Dimmer$/.test(preset)) return "dimmer";
    if (preset === "PositionPan") return "pan";
    if (preset === "PositionTilt") return "tilt";
    if (/^ShutterStrobe/.test(preset)) return "strobe";
    return "other";
  }
  const group = el.getElementsByTagName("Group")[0];
  if (!group || group.getAttribute("Byte") === "1") return "other";
  const g = group.textContent?.trim();
  if (g === "Intensity") return colorKind(el.getElementsByTagName("Colour")[0]?.textContent?.trim() ?? "") ?? "dimmer";
  return g === "Pan" ? "pan" : g === "Tilt" ? "tilt" : g === "Shutter" ? "strobe" : "other";
}

function fromQxf(xml: string, fallbackName: string): FixtureProfile[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const root = doc.documentElement;
  if (!root || root.tagName !== "FixtureDefinition" || doc.getElementsByTagName("parsererror").length) return [];
  const kids = (el: Element, tag: string) => Array.from(el.children).filter((c) => c.tagName === tag);
  const kinds = new Map(kids(root, "Channel").map((c) => [c.getAttribute("Name") ?? "", qxfKind(c)]));
  const model = clean(`${kids(root, "Manufacturer")[0]?.textContent ?? ""} ${kids(root, "Model")[0]?.textContent ?? ""}`) || fallbackName;
  const out: FixtureProfile[] = [];
  for (const mode of kids(root, "Mode")) {
    const list = kids(mode, "Channel").sort((a, b) => Number(a.getAttribute("Number")) - Number(b.getAttribute("Number")));
    if (!list.length || list.length > MAX_PROFILE_CHANNELS) continue;
    out.push({ id: "", name: clean(`${model} – ${clean(mode.getAttribute("Name")) || `${list.length} ch`}`), channels: list.map((c) => { const name = clean(c.textContent, 40); return { name, kind: kinds.get(name) ?? "other" }; }) });
  }
  return out;
}

/** Lamp types read from a file on this computer: Open Fixture Library (.json) or QLC+ (.qxf). One type per mode; empty when the file is neither. Ids are left blank for the caller. */
export function importFixtureFile(text: string, fileName = ""): FixtureProfile[] {
  const fallback = clean(fileName.replace(/\.[^.]+$/, "")) || "Import";
  const t = text.trimStart();
  try {
    if (t.startsWith("{")) { const doc = JSON.parse(t) as Record<string, unknown>; return Array.isArray(doc["modes"]) ? fromOfl(doc, fallback).slice(0, 40) : []; }
    if (t.startsWith("<")) return fromQxf(t, fallback).slice(0, 40);
  } catch { /* not a lamp file */ }
  return [];
}
