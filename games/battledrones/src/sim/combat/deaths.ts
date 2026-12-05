import { BUILDINGS, UNITS } from "../balance";
import { hasGoliath, unplant } from "../goliath";
import { dropLifts } from "../lift";
import { leaveWreck, scatterGantry } from "../salvage";
import { isMulti, otherSide, sidesOf } from "../sides";
import { bailOut, canBailOut } from "../transport";
import type { Building, Faction, Unit, World } from "../types";
import { buildingCenter, domainOf, hqOf, removeBuilding } from "../world";
import { eliminate, isOut, selfDestruct, sidesLeft } from "./elimination";
import { creditKill, killerOf } from "./kills";

/**
 * Remove dead entities, emit explosions, and settle the winner. Two passes:
 * every kill is credited while all of this tick's dead are still on the map
 * (so mutual kills credit both sides whatever the id order), then they go.
 *
 * A Condor shot down with squads aboard (transport.ts): over ground they
 * could stand on they bail out, hurt; otherwise they go down with it, each
 * a unit lost and killed with its own `death` event (the Condor's killer
 * gets the credit).
 *
 * A Goliath on a lift whose Condor fell drops first (lift.ts), so one the
 * fall destroys dies in this same pass. A side is beaten when its HQ falls
 * with no Goliath left, or its last Goliath falls with no HQ left.
 */
export function cleanupDeaths(w: World): void {
  dropLifts(w);
  const deadUnits: { u: Unit; killer: ReturnType<typeof killerOf> }[] = [];
  const deadBuildings: { b: Building; killer: ReturnType<typeof killerOf> }[] =
    [];
  /** Passengers lost with their Condor (over water or rock), and Condors whose squads bail out. */
  const lost: {
    u: Unit;
    carrier: Unit;
    killer: ReturnType<typeof killerOf>;
  }[] = [];
  const bail: Unit[] = [];
  for (const u of w.units.values()) {
    if (u.hp > 0) continue;
    const killer = killerOf(w, u.lastAttackerId);
    deadUnits.push({ u, killer });
    creditKill(w, u.faction, u.lastAttackerId, UNITS[u.kind].cost, false);
    if (!u.passengers?.length) continue;
    if (canBailOut(w, u)) bail.push(u);
    else
      for (const p of u.passengers) {
        lost.push({ u: p, carrier: u, killer });
        creditKill(w, p.faction, u.lastAttackerId, UNITS[p.kind].cost, false);
      }
  }
  for (const b of w.buildings.values()) {
    if (b.hp > 0) continue;
    deadBuildings.push({ b, killer: killerOf(w, b.lastAttackerId) });
    creditKill(
      w,
      b.faction,
      b.lastAttackerId,
      BUILDINGS[b.kind].cost || 500,
      true,
    );
  }
  for (const { u, killer } of deadUnits) {
    const id = u.id;
    w.units.delete(id);
    unplant(w, u); // (a dug-in Goliath's ground opens up)
    w.factions[u.faction].stats.unitsLost++;
    const air = domainOf(u) === "air";
    w.fx.push({
      type: "explosion",
      x: u.x,
      y: u.y,
      size: UNITS[u.kind].radius * 2,
      air,
      kind: "unit",
    });
    w.fx.push({
      type: "death",
      id,
      faction: u.faction,
      unitKind: u.kind,
      buildingKind: null,
      x: u.x,
      y: u.y,
      air,
      value: UNITS[u.kind].cost,
      ...killer,
      rank: u.rank,
      kills: u.kills,
      ...(u.free ? { free: true } : {}),
    });
    leaveWreck(w, u); // combat units leave salvage (salvage.ts)
  }
  for (const c of bail) bailOut(w, c); // squads aboard jump clear
  for (const { u, carrier, killer } of lost) {
    w.factions[u.faction].stats.unitsLost++;
    w.fx.push({
      type: "death",
      id: u.id,
      faction: u.faction,
      unitKind: u.kind,
      buildingKind: null,
      x: carrier.x,
      y: carrier.y,
      air: true,
      value: UNITS[u.kind].cost,
      ...killer,
      rank: u.rank,
      kills: u.kills,
      ...(u.free ? { free: true } : {}),
    });
  }
  for (const { carrier } of lost) carrier.passengers = [];
  for (const { b, killer } of deadBuildings) {
    if (b.kind === "gantry") scatterGantry(w, b); // a half-built Goliath strews scrap
    removeBuilding(w, b);
    w.factions[b.faction].stats.buildingsLost++;
    const value = BUILDINGS[b.kind].cost || 500;
    const c = buildingCenter(b);
    w.fx.push({
      type: "explosion",
      x: c.x,
      y: c.y,
      size: BUILDINGS[b.kind].size,
      air: false,
      kind: "building",
    });
    w.fx.push({
      type: "death",
      id: b.id,
      faction: b.faction,
      unitKind: null,
      buildingKind: b.kind,
      x: c.x,
      y: c.y,
      air: false,
      value,
      ...killer,
      rank: 0,
      kills: 0,
    });
    if (
      b.kind === "hq" &&
      w.winner === null &&
      !hasGoliath(w, b.faction) &&
      !isMulti(w)
    )
      w.winner = otherSide(b.faction);
  }
  // a free-for-all: sides are knocked out one by one, and the last one standing wins
  if (isMulti(w)) return settleFreeForAll(w);
  // the last Goliath of a side whose HQ is already gone (not Last Stand's waves: they never had one)
  for (const { u } of deadUnits)
    if (
      u.goliath &&
      w.winner === null &&
      !hqOf(w, u.faction) &&
      !hasGoliath(w, u.faction) &&
      (!w.survival || u.faction === w.survival.defender)
    )
      w.winner = otherSide(u.faction);
}

/**
 * After a free-for-all's deaths: a side left with no HQ and no Goliath is
 * knocked out (by whoever killed the last of them this tick), and anything a
 * knocked-out side still has (squads that bailed out of a Condor it lost)
 * goes too, the dead cleared at once. Then the last side standing wins (none
 * left, a draw: the last ones fell together).
 */
function settleFreeForAll(w: World): void {
  if (w.winner) return;
  let again = false;
  for (const f of sidesOf(w)) {
    if (isOut(w, f)) {
      if (selfDestruct(w, f)) again = true;
      continue;
    }
    if (hqOf(w, f) || hasGoliath(w, f)) continue;
    // who finished it: whoever killed its HQ or last Goliath this tick
    let by: Faction | null = null;
    for (const ev of w.fx)
      if (
        ev.type === "death" &&
        ev.faction === f &&
        (ev.buildingKind === "hq" || ev.unitKind === "goliath")
      )
        by = ev.by ?? null;
    eliminate(w, f, by);
    again = true;
  }
  if (again) return cleanupDeaths(w);
  const left = sidesLeft(w);
  if (left.length <= 1) w.winner = left[0] ?? "draw";
}
