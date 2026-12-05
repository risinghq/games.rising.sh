import { UNITS } from "../../balance";
import { nearestScrapTile } from "../../economy";
import { knownBuildings } from "../../fog";
import { cos, sin } from "../../fmath";
import type { Faction, Unit, World } from "../../types";
import { buildingCenter, dist } from "../../world";
import type { Sighting } from "../intel";
import { airspace, inMap, route } from "./airspace";
import type { CondorContext } from "./context";
import { CONDOR_AI } from "./tuning";

export interface DropPlan {
  drop: { x: number; y: number };
  waypoint: { x: number; y: number } | null;
  line: { x: number; y: number };
  /** Set on a lift to the front (frontDrop): where the squads head once down. */
  goal: { x: number; y: number } | null;
}

/** Is a drop point held by more armed ground enemies than squads worth `value` could take on? */
export function guarded(
  enemies: readonly Sighting[],
  value: number,
  p: { x: number; y: number },
): boolean {
  let v = 0;
  for (const e of enemies)
    if (
      UNITS[e.kind].dps > 0 &&
      UNITS[e.kind].domain === "ground" &&
      dist(e.x, e.y, p.x, p.y) <= CONDOR_AI.guardRadius
    )
      v += UNITS[e.kind].cost;
  return v > value * CONDOR_AI.guardShare;
}

/**
 * Where squads worth `value` aboard Condor `c` should drop and how to get
 * there: a point CONDOR_AI.standoff short of an enemy harvester line (a
 * visible harvester, a known Depot, else the mirror image of our own field)
 * that no guard we know of (`enemies`: seen or remembered) holds, no more
 * anti-air on it than AA_COVER, reached on a straight line or around one
 * flank waypoint that stays clear. Candidates are generated relative to the
 * line of flight, so red's choice is the mirror image of blue's. Null when
 * every way in is covered.
 */
export function planDrop(
  w: World,
  faction: Faction,
  c: Unit,
  hqC: { x: number; y: number },
  enemies: readonly Sighting[],
  value: number,
): DropPlan | null {
  const { covered, clear } = airspace(w, faction, enemies);
  // harvester lines, nearest to us first
  const lines: { x: number; y: number }[] = [];
  for (const e of enemies)
    if (e.kind === "harvester") lines.push({ x: e.x, y: e.y }); // (in sight: none is remembered)
  for (const kb of knownBuildings(w, faction))
    if (kb.kind === "depot") lines.push({ x: kb.tx + 1, y: kb.ty + 1 });
  if (lines.length === 0) {
    // their home field: the mirror image of ours
    const own = nearestScrapTile(w, hqC.x, hqC.y, faction);
    lines.push(
      own
        ? { x: w.width - own.x - 0.5, y: w.height - own.y - 0.5 }
        : { x: w.width - hqC.x, y: w.height - hqC.y },
    );
  }
  lines.sort(
    (a, b) => dist(a.x, a.y, hqC.x, hqC.y) - dist(b.x, b.y, hqC.x, hqC.y),
  );
  const ANGLES = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1];
  for (const t of lines.slice(0, 4)) {
    // approach from our side of it
    const d0 = Math.max(0.01, dist(c.x, c.y, t.x, t.y));
    const ux = (c.x - t.x) / d0;
    const uy = (c.y - t.y) / d0;
    for (const a of ANGLES) {
      const dx = ux * cos(a) - uy * sin(a);
      const dy = ux * sin(a) + uy * cos(a);
      const drop = inMap(w, {
        x: t.x + dx * CONDOR_AI.standoff,
        y: t.y + dy * CONDOR_AI.standoff,
      });
      if (covered(drop.x, drop.y) || guarded(enemies, value, drop)) continue;
      const waypoint = route(w, c, drop, clear);
      if (waypoint !== undefined)
        return { drop, waypoint, line: t, goal: null };
    }
  }
  return null;
}

/**
 * A lift to the front, for when no harvester line can be reached: the
 * biggest group of ours pushing out past CONDOR_AI.frontFrom (attacking or
 * attack-moving, worth CONDOR_AI.frontValue within 5 tiles of its lead) gets
 * the squads set down CONDOR_AI.frontBack behind it, if that spot and a way
 * there are clear of anti-air; they then follow it to where it's headed.
 * Squads walk at half a tank's speed: this is how they keep up with a wave.
 */
export function frontDrop(
  w: World,
  faction: Faction,
  c: Unit,
  ctx: CondorContext,
  enemies: readonly Sighting[],
): DropPlan | null {
  const { hqC } = ctx;
  const pushing = ctx.army.filter(
    (u) =>
      u.kind !== "mender" &&
      (u.order.type === "attack" || u.order.type === "attackMove") &&
      dist(u.x, u.y, hqC.x, hqC.y) > CONDOR_AI.frontFrom,
  );
  let lead: Unit | null = null;
  let leadValue = 0;
  for (const u of pushing) {
    let v = 0;
    for (const o of pushing)
      if (dist(o.x, o.y, u.x, u.y) <= 5) v += UNITS[o.kind].cost;
    if (v > leadValue) {
      leadValue = v;
      lead = u;
    }
  }
  if (!lead || leadValue < CONDOR_AI.frontValue) return null;
  const o = lead.order;
  let goal: { x: number; y: number } | null = null;
  if (o.type === "attackMove") goal = { x: o.x, y: o.y };
  else if (o.type === "attack") {
    const t = w.units.get(o.targetId);
    const b = w.buildings.get(o.targetId);
    goal = t ? { x: t.x, y: t.y } : b ? buildingCenter(b) : null;
  }
  if (!goal) return null;
  const back = Math.max(0.01, dist(lead.x, lead.y, hqC.x, hqC.y));
  const drop = inMap(w, {
    x: lead.x + ((hqC.x - lead.x) / back) * CONDOR_AI.frontBack,
    y: lead.y + ((hqC.y - lead.y) / back) * CONDOR_AI.frontBack,
  });
  const { covered, clear } = airspace(w, faction, enemies);
  if (covered(drop.x, drop.y)) return null;
  const waypoint = route(w, c, drop, clear);
  return waypoint === undefined ? null : { drop, waypoint, line: drop, goal };
}
