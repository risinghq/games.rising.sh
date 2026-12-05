import { BUILDINGS } from "../../sim/balance";
import { unitSeenBy } from "../../sim/infantry";
import type { Building, Faction, World } from "../../sim/types";
import { buildingCenter, domainOf, hqOf } from "../../sim/world";
import { enemyOf, type Frame } from "../frame";
import { refuse } from "./refusal";

/** An id from 23, "23" or "#23". */
export function idOf(v: unknown): number | null {
  if (typeof v === "number" && Number.isInteger(v)) return v;
  if (typeof v === "string" && /^#?\d+$/.test(v.trim()))
    return Number(v.trim().replace("#", ""));
  return null;
}

/** [x, y] from [12, 34], "12,34", {x, y}. */
export function coords(v: unknown): [number, number] | null {
  if (
    Array.isArray(v) &&
    v.length >= 2 &&
    v.every(
      (n) =>
        typeof n === "number" ||
        (typeof n === "string" && n.trim() !== "" && !isNaN(Number(n))),
    )
  )
    return [Number(v[0]), Number(v[1])];
  if (typeof v === "string") {
    const m =
      /^\s*\[?\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*\]?\s*$/.exec(
        v,
      );
    if (m) return [Number(m[1]), Number(m[2])];
  }
  if (v && typeof v === "object" && "x" in v && "y" in v)
    return [Number((v as { x: unknown }).x), Number((v as { y: unknown }).y)];
  return null;
}

/** A target point (world coordinates) from own-frame [x, y], "enemy-hq" or "#id". */
export function point(
  w: World,
  fr: Frame,
  side: Faction,
  v: unknown,
  key: string,
): { x: number; y: number } {
  if (v === undefined) refuse(`needs "${key}": [x, y]`);
  if (typeof v === "string" && /enemy.?hq/i.test(v)) {
    // public knowledge: the enemy HQ is the mirror image of yours
    const hq = hqOf(w, side);
    if (!hq) refuse("you have no HQ to mirror");
    const c = buildingCenter(hq!);
    return { x: w.width - c.x, y: w.height - c.y };
  }
  const id = typeof v === "string" && v.trim().startsWith("#") ? idOf(v) : null;
  if (id !== null) {
    const u = w.units.get(id);
    if (u && (u.faction === side || unitSeenBy(w, side, u)))
      return { x: u.x, y: u.y };
    const b = w.buildings.get(id);
    if (b && b.faction === side) return buildingCenter(b);
    const kb = w.fog[side].known.get(id);
    if (kb) {
      const s = BUILDINGS[kb.kind].size;
      return { x: kb.tx + s / 2, y: kb.ty + s / 2 };
    }
    refuse(`#${id} is not a unit or building you can see`);
  }
  const xy = coords(v);
  if (!xy || !xy.every(Number.isFinite))
    refuse(`"${key}" must be [x, y], got ${JSON.stringify(v)}`);
  const [x, y] = xy!;
  if (x < 0 || y < 0 || x >= w.width || y >= w.height)
    refuse(`${x},${y} is off the map (0-${w.width - 1}, 0-${w.height - 1})`);
  return fr.center(x, y);
}

export function ownBuilding(w: World, side: Faction, v: unknown): Building {
  const id = idOf(v);
  const b = id === null ? undefined : w.buildings.get(id);
  if (!b || b.faction !== side)
    refuse(`${JSON.stringify(v)} is not one of your buildings`);
  return b!;
}

/** An enemy the side may target: a unit it sees now, or a building it remembers. */
export function enemyTarget(
  w: World,
  side: Faction,
  id: number,
): { domain: "ground" | "air"; label: string } {
  const u = w.units.get(id);
  if (u && u.faction === enemyOf(side)) {
    if (!unitSeenBy(w, side, u)) refuse(`enemy #${id} is not in sight`);
    return { domain: domainOf(u), label: `${u.kind} #${id}` };
  }
  const kb = w.fog[side].known.get(id);
  if (kb) return { domain: "ground", label: `${kb.kind} #${id}` };
  if (u || w.buildings.get(id)?.faction === side)
    refuse(`#${id} is one of yours`);
  return refuse(`#${id} is not an enemy you can see or remember`);
}
