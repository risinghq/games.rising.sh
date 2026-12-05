import { UNITS } from "../../sim/balance";
import type { Faction, UnitKind } from "../../sim/types";
import { SIDE_NAME } from "../../core/side-style";
import type { MapRefs } from "./records";

export const fmtTime = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** "mid-map", "near your base", "in the north-east"… */
export function placeName(
  refs: MapRefs,
  x: number,
  y: number,
  pov: Faction | null,
): string {
  for (const f of Object.keys(refs.hq) as Faction[]) {
    const h = refs.hq[f];
    if (!h || Math.hypot(h.x - x, h.y - y) > 11) continue;
    if (pov === null) return `at ${SIDE_NAME[f]}'s base`;
    // (a free-for-all names whose base it was: "they" could be any of three)
    return f === pov
      ? "at your base"
      : Object.keys(refs.hq).length > 2
        ? `at ${SIDE_NAME[f]}'s base`
        : "at their base";
  }
  const dx = x - refs.width / 2;
  const dy = y - refs.height / 2;
  if (Math.hypot(dx, dy) < Math.min(refs.width, refs.height) * 0.14)
    return "mid-map";
  const dirs = [
    "north",
    "north-east",
    "east",
    "south-east",
    "south",
    "south-west",
    "west",
    "north-west",
  ];
  const a = Math.atan2(dx, -dy); // 0 = north, clockwise
  const i = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return `in the ${dirs[i]}`;
}

export const unitName = (k: UnitKind | null) => (k ? UNITS[k].name : "");
export const shortK = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
