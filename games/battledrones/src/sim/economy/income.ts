import { ECONOMY, TICK_RATE } from "../balance";
import { hasGoliath } from "../goliath";
import { moveUnitToward } from "../movement";
import { isStunned } from "../stun";
import { Terrain, type World } from "../types";
import {
  isResource,
  nearestDropSite,
  sideFrame,
  tileIndex,
  type DropSite,
} from "../world";
import { incomeOf, rulesOf } from "../rules";
import { hypot } from "../fmath";
import { QUARTER, turnTile } from "../sides";
import { nearestReachableResource } from "./resources";

/** Passive HQ income so no side can be left permanently broke. */
export function tickTrickle(w: World): void {
  if ((w.tick + 1) % TICK_RATE !== 0) return; // once per full second
  for (const b of w.buildings.values())
    if (b.kind === "hq") {
      w.factions[b.faction].scrap +=
        (rulesOf(w).hqTrickle ?? ECONOMY.hqTrickle) * incomeOf(w, b.faction);
    }
}

/** Distance from a point to a drop site's footprint (0 inside). */
function distToSite(s: DropSite, x: number, y: number): number {
  const dx = Math.max(s.tx - x, 0, x - (s.tx + s.size));
  const dy = Math.max(s.ty - y, 0, y - (s.ty + s.size));
  return hypot(dx, dy);
}

/** Ticks a harvester keeps running for home after being shot. */
const FLEE_TICKS = 4 * TICK_RATE;

/** Where a harvester parks to unload at a drop site: just outside the footprint, nearest side. */
function dockPoint(
  w: World,
  b: DropSite,
  x: number,
  y: number,
): { x: number; y: number } {
  const q = QUARTER[b.faction];
  if (q === 1 || q === 3) {
    // a quarter-turned side: worked out in its own frame (as blue's), then turned back
    const fr = sideFrame(w, b.faction);
    const [tx, ty] = turnTile(4 - q, w.width, w.height, b.tx, b.ty, b.size);
    const p = fr.toFrame({ x, y });
    return fr.toWorld(
      dockPoint(w, { ...b, faction: "blue", tx, ty }, p.x, p.y),
    );
  }
  const size = b.size;
  const cx = Math.max(b.tx + 0.5, Math.min(b.tx + size - 0.5, x));
  const cy = Math.max(b.ty + 0.5, Math.min(b.ty + size - 0.5, y));
  // push the clamped point out of the footprint toward the harvester (ties
  // break toward the side's own east/south, so red docks as blue's mirror)
  const c = { x: b.tx + size / 2, y: b.ty + size / 2 };
  const red = b.faction === "red";
  const dx = cx - c.x;
  const dy = cy - c.y;
  const east = dx > 0 || (dx === 0 && !red);
  const south = dy > 0 || (dy === 0 && !red);
  if (Math.abs(dx) >= Math.abs(dy))
    return { x: east ? b.tx + size + 0.5 : b.tx - 0.5, y: cy };
  return { x: cx, y: south ? b.ty + size + 0.5 : b.ty - 0.5 };
}

export function tickHarvest(w: World): void {
  for (const u of w.units.values()) {
    if (u.order.type !== "harvest") continue;
    if (isStunned(w, u.id)) continue; // EMP'd: frozen in place
    const o = u.order;
    const perTick = (rate: number) => rate / TICK_RATE;

    // under fire: abandon mining and run for a drop-off until the heat is off
    // (toBase/unloading already head home, so only interrupt field phases)
    if (
      w.tick - u.damagedTick < FLEE_TICKS &&
      (o.phase === "toField" || o.phase === "harvesting")
    ) {
      const home = nearestDropSite(w, u.faction, u.x, u.y, "ground");
      if (home) {
        const d = dockPoint(w, home, u.x, u.y);
        moveUnitToward(w, u, d.x, d.y);
        o.phase = "toField"; // resume mining from scratch once safe
        continue;
      }
    }

    if (o.phase === "toField") {
      // already standing on minable scrap? dig in right here — this also
      // resolves the jam where several harvesters contest one tile centre
      // and separation steering keeps all but one from ever "arriving"
      const curI = tileIndex(w, Math.floor(u.x), Math.floor(u.y));
      if (
        isResource(w, curI) &&
        hypot(Math.floor(u.x) - o.fieldX, Math.floor(u.y) - o.fieldY) < 4
      ) {
        o.fieldX = Math.floor(u.x);
        o.fieldY = Math.floor(u.y);
        o.phase = "harvesting";
        continue;
      }
      const i = tileIndex(w, o.fieldX, o.fieldY);
      if (!isResource(w, i)) {
        const next = nearestReachableResource(w, u.x, u.y, u.faction);
        if (!next) {
          u.order = { type: "idle" };
          continue;
        }
        o.fieldX = next.x;
        o.fieldY = next.y;
      }
      if (moveUnitToward(w, u, o.fieldX + 0.5, o.fieldY + 0.5)) {
        // unreachable fields make moveUnitToward "arrive" instantly — only
        // start digging if we're really there
        if (hypot(o.fieldX + 0.5 - u.x, o.fieldY + 0.5 - u.y) < 2.2)
          o.phase = "harvesting";
        else {
          // that field is cut off — settle for the nearest one we can reach
          const next = nearestReachableResource(w, u.x, u.y, u.faction);
          if (next && (next.x !== o.fieldX || next.y !== o.fieldY)) {
            o.fieldX = next.x;
            o.fieldY = next.y;
            u.path = null;
          } else u.order = { type: "idle" };
        }
      }
    } else if (o.phase === "harvesting") {
      const i = tileIndex(w, o.fieldX, o.fieldY);
      const available = w.scrap[i]!;
      if (available <= 0) {
        o.phase = "toField";
        continue;
      }
      const value = w.terrain[i] === Terrain.Crystal ? ECONOMY.crystalValue : 1;
      const room = (ECONOMY.harvesterCapacity - u.cargo) / value;
      const mined = Math.min(perTick(ECONOMY.harvestRate), available, room);
      u.cargo += mined * value;
      w.scrap[i] = Math.max(0, available - mined);
      if (u.cargo >= ECONOMY.harvesterCapacity - 1e-6) {
        u.cargo = ECONOMY.harvesterCapacity;
        o.phase = "toBase";
      }
    } else if (o.phase === "toBase") {
      // (an anchored Goliath counts; once it starts packing up it doesn't, and this reroutes)
      const home = nearestDropSite(w, u.faction, u.x, u.y, "ground");
      if (!home) {
        // a base on the move (a Goliath packing up, walking or on a lift) will dig in again: wait for it, loaded
        if (!hasGoliath(w, u.faction)) u.order = { type: "idle" };
        continue;
      }
      const d = dockPoint(w, home, u.x, u.y);
      if (moveUnitToward(w, u, d.x, d.y) || distToSite(home, u.x, u.y) < 1.2) {
        o.phase = "unloading";
        const c = { x: home.tx + home.size / 2, y: home.ty + home.size / 2 };
        const amount = u.cargo * incomeOf(w, u.faction);
        w.fx.push({
          type: "deposit",
          faction: u.faction,
          id: u.id,
          x: c.x,
          y: c.y,
          amount,
        });
      }
    } else {
      // unloading
      const transfer = Math.min(perTick(ECONOMY.unloadRate), u.cargo);
      u.cargo -= transfer;
      const f = w.factions[u.faction];
      const mult = incomeOf(w, u.faction);
      f.scrap += transfer * mult;
      f.stats.scrapHarvested += transfer * mult;
      if (u.cargo <= 1e-6) {
        u.cargo = 0;
        o.phase = "toField";
      }
    }
  }
}
