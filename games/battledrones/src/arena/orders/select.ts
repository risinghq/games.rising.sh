import { UNITS } from "../../sim/balance";
import { isInfantry, unitSeenBy } from "../../sim/infantry";
import type { Faction, Unit, UnitKind, World } from "../../sim/types";
import type { Frame } from "../frame";
import { idOf } from "./args";
import { isArmy, unitKindOf } from "./names";
import { refuse } from "./refusal";

/**
 * Units from a list of ids and selector strings: "army", "all", "idle army",
 * "stinger"/"all stingers", "idle wasp", "army near 30,25" (6 tiles) or
 * "stinger near 30,25 r4".
 */
export function selectUnits(
  w: World,
  fr: Frame,
  side: Faction,
  spec: unknown,
): Unit[] {
  if (spec === undefined || spec === null)
    refuse('which units? give ids or a selector like "army"');
  const items = Array.isArray(spec) ? spec : [spec];
  const picked = new Map<number, Unit>();
  for (const item of items) {
    const id = idOf(item);
    if (id !== null) {
      const u = w.units.get(id);
      if (!u || u.faction !== side) refuse(notAUnit(w, side, id, items));
      picked.set(id, u!);
      continue;
    }
    if (typeof item !== "string")
      refuse(`can't read unit ${JSON.stringify(item)}`);
    for (const u of selector(w, fr, side, item as string)) picked.set(u.id, u);
  }
  if (picked.size === 0) refuse(`no units match ${JSON.stringify(spec)}`);
  return [...picked.values()];
}

/** Why `id` in a unit list isn't one of the side's units, and what was probably meant. */
function notAUnit(
  w: World,
  side: Faction,
  id: number,
  items: unknown[],
): string {
  const aboard = [...w.units.values()].find(
    (c) => c.faction === side && c.passengers?.some((p) => p.id === id),
  );
  if (aboard) return `#${id} is aboard Condor #${aboard.id}: unload it first`;
  if (w.buildings.get(id)?.faction === side)
    return `#${id} is one of your buildings, not a unit`;
  const u = w.units.get(id);
  if (u && unitSeenBy(w, side, u))
    return `#${id} is an enemy ${u.kind}: give your own units, and the enemy as the "target" of an attack`;
  // [28, 38]: a tile where unit ids belong
  const looksLikeTile =
    items.length === 2 &&
    items.every(
      (v) => typeof v === "number" && v >= 0 && v < Math.max(w.width, w.height),
    );
  if (looksLikeTile)
    return `#${id} is not one of your units: unit lists take unit ids ("#97") or selectors ("army"); a tile [x, y] goes in "to"`;
  return `#${id} is not one of your units (destroyed, or never yours): use the ids in this round's observation`;
}

function selector(w: World, fr: Frame, side: Faction, s: string): Unit[] {
  let text = s.trim().toLowerCase();
  let near: { x: number; y: number; r: number } | null = null;
  const m =
    /\s*(?:near|at|around)\s+(-?\d+)\s*[, ]\s*(-?\d+)(?:\s*(?:r|radius)\s*(\d+))?\s*$/.exec(
      text,
    );
  if (m) {
    near = {
      x: Number(m[1]) + 0.5,
      y: Number(m[2]) + 0.5,
      r: m[3] ? Number(m[3]) : 6,
    };
    text = text.slice(0, m.index).trim();
  }
  const idle = /\bidle\b/.test(text);
  text = text
    .replace(/\bidle\b/, "")
    .replace(/\ball\b/, "")
    .replace(/\bmy\b/, "")
    .replace(/\bunits?\b/, "")
    .trim();
  let match: (k: UnitKind) => boolean;
  if (text === "" || text === "everything") match = () => true;
  else if (text === "army" || text === "combat") match = isArmy;
  else if (text === "infantry" || text === "squads")
    match = (k) => isInfantry(k);
  else if (text === "air" || text === "aircraft")
    match = (k) => UNITS[k].domain === "air" && isArmy(k);
  else if (text === "ground" || text === "tanks" || text === "vehicles")
    match = (k) => UNITS[k].domain === "ground" && isArmy(k) && !isInfantry(k);
  else {
    const k = unitKindOf(text);
    if (!k)
      refuse(
        `can't read selector "${s}": try "army", "all", "idle army", "stinger", "army near 30,25"`,
      );
    match = (x) => x === k;
  }
  const out: Unit[] = [];
  for (const u of w.units.values()) {
    if (u.faction !== side || !match(u.kind)) continue;
    if (idle && u.order.type !== "idle") continue;
    if (near) {
      const p = fr.pt(u.x, u.y);
      if (Math.hypot(p.x - near.x, p.y - near.y) > near.r) continue;
    }
    out.push(u);
  }
  return out;
}
