import { BUILDINGS, UNITS } from "../../sim/balance";
import type { BuildingKind, Unit, UnitKind } from "../../sim/types";

export const UNIT_KINDS = Object.keys(UNITS) as UnitKind[];
export const BUILDING_KINDS = Object.keys(BUILDINGS) as BuildingKind[];

/** Units that fight (not harvesters, not the unarmed Condor and Scout). */
export const isArmy = (k: UnitKind): boolean =>
  k !== "harvester" && k !== "condor" && k !== "scout";

/** Accept "attack_move", "attackMove", "attack-move"… */
export const norm = (k: string) => k.toLowerCase().replace(/[-_\s]/g, "");

/** The kind named by a word ("stingers", "Flak Crawler", "flak"). */
export function unitKindOf(s: string): UnitKind | null {
  const n = norm(s);
  for (const k of UNIT_KINDS)
    if (
      norm(k) === n ||
      norm(k) + "s" === n ||
      norm(UNITS[k].name) === n ||
      norm(UNITS[k].name) + "s" === n
    )
      return k;
  if (n === "flak" || n === "flaks") return "flak-crawler";
  if (n === "rocket" || n === "rockets") return "rocket-squad";
  return null;
}

export function buildingKindOf(s: string): BuildingKind | null {
  const n = norm(s);
  for (const k of BUILDING_KINDS)
    if (norm(k) === n || norm(k) + "s" === n || norm(BUILDINGS[k].name) === n)
      return k;
  if (n === "sam") return "sam-site";
  if (n === "fab" || n === "factory") return "fab-plant";
  return null;
}

export const an = (s: string) => `${/^[aeiou]/.test(s) ? "an" : "a"} ${s}`;
export const countOf = (n: number, s: string) =>
  `${n} ${s}${n === 1 ? "" : "s"}`;

/** "stinger ×3, wasp" for a set of units. */
export function describe(units: Unit[]): string {
  const m = new Map<UnitKind, number>();
  for (const u of units) m.set(u.kind, (m.get(u.kind) ?? 0) + 1);
  return [...m].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(", ");
}
