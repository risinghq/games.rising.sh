// ============================================================================
//  HUD: clock, place, objective tracker, minimap, party & warmth, spells,
//  dialogue & choices, toasts, journal, world map, menu, title & ending
// ============================================================================
import type * as THREE from "three";
import { longFieldK, wFields } from "../core/terrain/layout.js";
import { wDowns, wFen, wGloam } from "../core/terrain/natural-height.js";
import { mountainH } from "../core/terrain/height-cache.js";
import { UG } from "../under/state.js";
import type { ActorEntity } from "../chars/types.js";
import type { EditorArea } from "../areas/types.js";

export const $ = (id: string) => document.getElementById(id) as HTMLElement;
// straight quotes → typographic ones, for everything the player reads
export const curly = (s: string) =>
  typeof s !== "string" || (s.indexOf("'") < 0 && s.indexOf('"') < 0)
    ? s
    : s
        .replace(
          /(^|[\s([{\u2014\u2013-])'(?=(em|til|tis|twas|cause|round|n|ere|neath)\b)/gi,
          "$1\u2019",
        )
        .replace(/(^|[\s([{\u2014\u2013-])'/g, "$1\u2018")
        .replace(/'/g, "\u2019")
        .replace(/(^|[\s([{\u2014\u2013-])"/g, "$1\u201C")
        .replace(/"/g, "\u201D");
export const MAPR = { x0: -178, z0: -168, size: 356 }; // the square of the world the maps cover
export const MAPDOTS: { x: number; z: number; c: string; r: number }[] = []; // extra map marks (rocks, stones, beacons)
export const MAP_LABELS: [string, number, number, number][] = [
  ["Emberwick", 0, 2, 1],
  ["Southfields", 26, 82, 0.8],
  ["The Long Field", -13, 122, 0.7],
  ["Wisp Fen", -112, 66, 0.9],
  ["Barrow Downs", -118, -20, 0.9],
  ["Kindling Stones", -112, -72, 0.6],
  ["The Gloamwood", 98, -42, 0.9],
  ["The Hollow", 118, -100, 0.6],
  ["Grumblethorn's Mountain", -10, -92, 0.8],
  ["North Watch", 12, -45, 0.55],
  ["Orchard", 74, 62, 0.6],
  ["Crossroads", 6, 143, 0.55],
  ["Founders' Barrow", -140, -27, 0.55],
  ["Hesk's Isle", -118, 99, 0.55],
];
export const SPELL_ICON: Record<string, string> = {
  mend: '<svg viewBox="0 0 32 32"><path d="M16 29c-6 0-10-4-10-9.5 0-5 4-8 6-13 1 3 3 4.5 4 4.5 0-3 1.5-6 4-8 1 5 6 8.5 6 16.5 0 5.5-4 9.5-10 9.5z" fill="#ffb04a"/><path d="M16 14v10M11 19h10" stroke="#5a2a08" stroke-width="2.6" stroke-linecap="round"/></svg>',
  flare:
    '<svg viewBox="0 0 32 32"><g stroke="#fff0c0" stroke-width="2.2" stroke-linecap="round"><path d="M16 3v6M16 23v6M3 16h6M23 16h6M6.8 6.8l4.2 4.2M21 21l4.2 4.2M6.8 25.2l4.2-4.2M21 11l4.2-4.2"/></g><circle cx="16" cy="16" r="5" fill="#ffe08a"/></svg>',
  reveal:
    '<svg viewBox="0 0 32 32"><path d="M2.5 16C6 9.5 10.5 6.5 16 6.5S26 9.5 29.5 16C26 22.5 21.5 25.5 16 25.5S6 22.5 2.5 16z" fill="none" stroke="#bfe0ff" stroke-width="2"/><circle cx="16" cy="16" r="5.2" fill="#bfe0ff"/><circle cx="16" cy="16" r="2.2" fill="#1a2a3a"/></svg>',
  wisp: '<svg viewBox="0 0 32 32"><path d="M8 26c3-1 6-3 8-7" stroke="#7affa8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/><path d="M5 22c2 0 4-1 6-3" stroke="#7affa8" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".4"/><circle cx="20" cy="12" r="6.5" fill="#7affa8" opacity=".35"/><circle cx="20" cy="12" r="3.8" fill="#d0ffe0"/></svg>',
};
export type RegionName =
  | "village"
  | "fields"
  | "field"
  | "fen"
  | "downs"
  | "gloam"
  | "mountain"
  | "vale";
export const REGION_NAMES: Record<RegionName, [string, string]> = {
  village: ["Emberwick", "a village with one fire"],
  fields: ["Southfields", "the farms of the valley floor"],
  field: ["The Long Field", "where the last sheaf stands"],
  fen: ["The Wisp Fen", "reeds, pools and little lights"],
  downs: ["The Barrow Downs", "old graves on the high grass"],
  gloam: ["The Gloamwood", "the wood that went cold"],
  mountain: ["Under the Mountain", "the cliffs of Grumblethorn’s fell"],
  vale: ["The Vale", "between the village and the wild"],
};
export function regionAt(x: number, z: number): RegionName | null {
  if (UG.zone) return null;
  if (longFieldK(x, z) > 0.5) return "field";
  if (wGloam(x, z) > 0.45) return "gloam";
  if (wFen(x, z) > 0.45) return "fen";
  if (wDowns(x, z) > 0.45) return "downs";
  if (Math.hypot(x, z) < 56) return "village";
  if (mountainH(x, z) > 1.2) return "mountain";
  if (wFields(x, z) > 0.5) return "fields";
  return "vale";
}

export interface ActorBubble {
  c: ActorEntity;
  el: HTMLElement;
  t: number;
  off?: boolean;
  sx?: number;
  sy?: number;
  w?: number;
  h?: number;
}
export interface ActorToast {
  el: HTMLElement;
  title: string;
  text: string;
  t: number;
  out?: boolean;
}
export interface ActorTyping {
  text: string;
  el: HTMLElement;
  acc: number;
}
export interface ActorMapSpot {
  x: number;
  z: number;
  lit?: boolean;
  wayfire?: boolean;
  beacon?: boolean;
  label?: string;
}
export const uiState = {
  bubbles: [] as ActorBubble[],
  toasts: [] as ActorToast[],
  dlgTyping: null as ActorTyping | null,
  mapBase: null as HTMLCanvasElement | null,
  mapUG: null as HTMLCanvasElement | null,
  colliderLines: null as THREE.LineSegments[] | null,
  bannerT: 0,
  lastPlace: "",
  region: null as RegionName | null,
  regionT: 0,
  paused: false,
  idle: 0,
  mapT: 0,
  statT: 0,
  trackT: 0,
  trackId: null as string | null,
  areaIn: null as EditorArea | null,
  mapHoverF: null as ActorMapSpot | null,
  warmEl: null as HTMLElement | null,
  _fn: undefined as string | undefined,
  _dl: undefined as string | undefined,
  _pv: undefined as string | undefined,
  _pn: undefined as string | undefined,
  _pt: undefined as string | undefined,
};
