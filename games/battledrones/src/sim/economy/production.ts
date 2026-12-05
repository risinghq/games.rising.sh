import { BUILDINGS, GOLIATH, TICK_RATE, UNITS } from "../balance";
import { isAnchored } from "../goliath";
import { isStunned } from "../stun";
import { type Building, type Unit, type World } from "../types";
import {
  buildingCenter,
  hasBuilding,
  isResource,
  spawnUnit,
  tileIndex,
} from "../world";
import { applySpawnRank, rulesOf } from "../rules";
import { atan2 } from "../fmath";
import { findSpawnSpot } from "./spawn";
import { nearestReachableResource } from "./resources";

export function tickProduction(w: World): void {
  for (const b of w.buildings.values()) {
    const head = b.queue[0];
    if (!head) continue;
    if (isStunned(w, b.id)) continue; // EMP'd: production paused
    // a unit whose tech building was lost pauses (stays queued)
    if (
      UNITS[head.kind].requires &&
      !hasBuilding(w, b.faction, UNITS[head.kind].requires!)
    )
      continue;
    const total = UNITS[head.kind].buildTime * TICK_RATE;
    const before = head.remaining;
    head.remaining -= rulesOf(w).buildSpeed;
    if (head.kind === "goliath")
      goliathBuildNews(w, b, total, before, head.remaining);
    if (head.remaining > 0) continue;
    b.queue.shift();
    const size = BUILDINGS[b.kind].size;
    // (an outpost rolls out round itself, even out on an island)
    const spot = findSpawnSpot(
      w,
      { tx: b.tx, ty: b.ty, size, faction: b.faction },
      head.kind,
      !b.outpost,
    );
    const u = spawnUnit(w, head.kind, b.faction, spot.x, spot.y);
    applySpawnRank(w, u);
    const c = buildingCenter(b);
    u.facing = u.aim = atan2(spot.x - c.x, -(spot.y - c.y));
    w.factions[b.faction].stats.unitsBuilt++;
    w.fx.push({ type: "built", faction: b.faction, id: u.id });
    if (u.goliath)
      w.fx.push({
        type: "goliathRollout",
        faction: b.faction,
        id: u.id,
        buildingId: b.id,
        x: u.x,
        y: u.y,
      });
    applyRally(w, u, b.rally);
  }
  // anchored Goliaths train infantry (paused while it walks, packs up or is EMP'd)
  for (const g of w.units.values()) {
    const head = g.goliath?.queue[0];
    if (!head || !isAnchored(g) || isStunned(w, g.id)) continue;
    if (
      UNITS[head.kind].requires &&
      !hasBuilding(w, g.faction, UNITS[head.kind].requires!)
    )
      continue;
    if ((head.remaining -= rulesOf(w).buildSpeed) > 0) continue;
    g.goliath!.queue.shift();
    const size = GOLIATH.footprint;
    // around its feet, even out on an island (no special island rules for a Goliath)
    const spot = findSpawnSpot(
      w,
      { tx: g.x - size / 2, ty: g.y - size / 2, size, faction: g.faction },
      head.kind,
      false,
    );
    const u = spawnUnit(w, head.kind, g.faction, spot.x, spot.y);
    applySpawnRank(w, u);
    u.facing = u.aim = atan2(spot.x - g.x, -(spot.y - g.y));
    w.factions[g.faction].stats.unitsBuilt++;
    w.fx.push({ type: "built", faction: g.faction, id: u.id });
    applyRally(w, u, g.goliath!.rally);
  }
}

/** A Gantry's Goliath build ticked from `before` to `after` (of `total`) remaining: public news when it starts and nears the end. */
function goliathBuildNews(
  w: World,
  b: Building,
  total: number,
  before: number,
  after: number,
): void {
  const c = buildingCenter(b);
  const ev = (stage: "started" | "nearlyDone") =>
    w.fx.push({
      type: "goliathBuild",
      faction: b.faction,
      buildingId: b.id,
      stage,
      x: c.x,
      y: c.y,
    });
  if (before >= total) ev("started");
  const line = total * (1 - GOLIATH.nearlyDone);
  if (before > line && after <= line && after > 0) ev("nearlyDone");
}

function applyRally(
  w: World,
  u: Unit,
  rally: { x: number; y: number } | null,
): void {
  if (!rally) {
    // fresh harvesters go straight to work on the nearest field
    if (u.kind === "harvester") {
      const f = nearestReachableResource(w, u.x, u.y, u.faction);
      if (f)
        u.order = {
          type: "harvest",
          fieldX: f.x,
          fieldY: f.y,
          phase: "toField",
        };
    }
    return;
  }
  const { x, y } = rally;
  if (
    u.kind === "harvester" &&
    isResource(w, tileIndex(w, Math.floor(x), Math.floor(y)))
  ) {
    u.order = {
      type: "harvest",
      fieldX: Math.floor(x),
      fieldY: Math.floor(y),
      phase: "toField",
    };
  } else {
    u.order = { type: "attackMove", x, y };
  }
}
