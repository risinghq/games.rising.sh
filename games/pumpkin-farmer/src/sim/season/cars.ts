// Cars on the lane and at the kerb: pulling up, waiting for the door, driving off.
import { PLACES, ROAD, aisleZ } from "../layout.js";
import * as traffic from "../traffic.js";
import { hired } from "../economy.js";
import type { State, Ctx } from "../types.js";
import type { Car, Season, Walker, Family } from "../state.js";
import { ROAD_Z0, ROAD_Z1, S, atStand, r3 } from "./ctx.js";
import { freeSpace } from "./parking.js";
import { near } from "./paths.js";

// families on their way home: in their car, walking to the curb, waiting there
export const LEAVING = new Set(["car", "out", "curb"]);
export const browsing = (f: Family) =>
  !LEAVING.has(f.state) && f.state !== "queue" && f.state !== "toQueue";
export const atSea = (f: Family) => f.x > PLACES.sea.edge; // a seal in the water swims (quicker than a flump)
export const carOf = (s: State, f: Family) =>
  s.season.cars.find((c) => c.id === f.car) || null;
export const beachSpot = (se: Season) => {
  const used = se.cars.filter(traffic.holdsSpace).map((c: Car) => c.bz),
    B = ROAD.sand;
  return {
    x: B.x,
    z: B.spots.find((z) => !used.includes(z)) ?? B.spots[0] ?? 0,
  };
};
export function gone(s: State, _ctx: Ctx, f: Family) {
  const i = s.season.families.indexOf(f);
  if (i >= 0) s.season.families.splice(i, 1);
}
// The road, one tick (sim/traffic.js): cars come in, pull up at the drop-off and drive on up the beach. There a family
// hops out into the patch, or hops in from the verge once they're at the door; riding families go where their car goes.
export function carsTick(s: State, ctx: Ctx) {
  const se = s.season;
  if (!se.cars.length) return;
  // anyone on foot on the road or about to step off its verge (the cars look out for them)
  const walkers = [];
  if (se.farmer.z > ROAD_Z0 && se.farmer.z < ROAD_Z1)
    walkers.push({ id: 0, x: se.farmer.x, z: se.farmer.z });
  for (const f of se.families)
    if (f.state !== "car" && f.z > ROAD_Z0 && f.z < ROAD_Z1)
      walkers.push({ id: f.id, x: f.x, z: f.z });
  if (se.runaway) walkers.push({ id: -1, x: se.runaway.x, z: se.runaway.z });
  // a car's family (a dozen or so on the farm: a scan beats building a Map every tick)
  const fam = {
    get: (id: number) => {
      for (const f of se.families) if (f.id === id) return f;
      return undefined;
    },
  };
  const done = traffic.tick(
    se,
    walkers,
    (c) => atStop(s, ctx, c, fam.get(c.fam)),
    () => {},
    (c, door) =>
      door ? atDoor(fam.get(c.fam), c) : carReady(s, fam.get(c.fam)),
  );
  for (const c of done) {
    const f = fam.get(c.fam);
    if (c.k === "home") {
      if (f) gone(s, ctx, f);
      se.cars.splice(se.cars.indexOf(c), 1);
    } else if (c.r === "beach") {
      if (c.k === "round") Object.assign(c, { r: "sand", s: 0, v: 0, t: 0 });
      else {
        c.k = "parked";
        c.v = 0;
      }
    } else if (c.r === "sand")
      Object.assign(c, {
        r: "stand",
        k: "fetch",
        s: 0,
        v: 0,
        t: 0,
        q: ++se.fogSeq,
      }); // round and back for them
    else se.cars.splice(se.cars.indexOf(c), 1); // parked in the lot, in the fog
  }
  // a pick-up car standing still with its family at its door (at its space, or still waiting its turn): in they hop
  for (const c of se.cars) {
    if (c.k !== "fetch" || c.r !== "stand" || c.q >= 0 || c.v > 0 || c.wait > 0)
      continue;
    const f = fam.get(c.fam);
    if (!f) {
      c.k = "home";
      c.slot = -1;
      continue;
    }
    const d = traffic.doorOf(c);
    if (f.state !== "curb" || f.go !== "door" || !near(f, d.x, d.z, 0.3))
      continue;
    Object.assign(c, { k: "home", slot: -1, wait: S.car.board });
    Object.assign(f, traffic.carPos(c), { state: "car", bubble: null });
    freeSpace(s, ctx, f);
  }
  for (const c of se.cars) {
    // riding families go where their car goes
    if (c.q >= 0 || c.v <= 0) continue; // (in the fog, or standing: where they were)
    const f = fam.get(c.fam);
    if (f && f.state === "car" && f.car === c.id) {
      const p = traffic.carPos(c);
      f.x = p.x;
      f.z = p.z;
    }
  }
}
// A pick-up car waiting in the fog comes in once its family is about as far from the pick-up as it is (S.car.call ticks):
// the rest of their walk to the line and a turn at the till for each family ahead of them (quick with you behind the
// counter, Gran's pace without), or the rest of their walk out. A car there too soon would hold up everyone behind it.
function carReady(s: State, f: Family | undefined) {
  if (!f || f.state === "curb") return true;
  if (f.state === "out") return pathLeft(f) / f.spd <= S.car.call;
  if (f.state !== "queue" && f.state !== "toQueue") return false;
  const se = s.season,
    turn = atStand(s)
      ? 2
      : hired(s, "dez") && !se.dez.away
        ? S.servers.dez
        : S.servers.gran;
  const ahead = f.state === "queue" ? se.queue.indexOf(f.id) : se.queue.length;
  return (
    (f.state === "toQueue" ? pathLeft(f) / f.spd : 0) + ahead * turn <=
    S.car.call
  );
}
// ...and its family is right by its door, about to hop in (it stops for them)
function atDoor(f: Family | undefined, c: Car) {
  if (!f || f.go !== "door" || (f.state !== "out" && f.state !== "curb"))
    return false;
  const d = traffic.doorOf(c);
  return near(f, d.x, d.z, 1.2);
}
function pathLeft(w: Walker) {
  let d = 0,
    x = w.x,
    z = w.z;
  for (let i = w.pi; i < w.path.length && d <= 99; i++) {
    const [px = x, pz = z] = w.path[i] ?? [];
    d += Math.hypot(px - x, pz - z);
    x = px;
    z = pz;
  }
  return d;
}
function atStop(_s: State, _ctx: Ctx, c: Car, f: Family | undefined) {
  const d = traffic.door(c.r, c.slot),
    x = r3(d.x),
    z = r3(d.z);
  if (c.k === "drop") {
    // out of the door on the patch side and straight into the front row's aisle
    c.k = "park";
    c.wait = S.car.drop;
    c.slot = -1;
    if (!f || f.state !== "car") return;
    Object.assign(f, {
      state: "in",
      x,
      z,
      path: [[x, aisleZ(0)]],
      pi: 0,
      target: { x, z: aisleZ(0) },
    });
  } // (a pick-up waits there for its family: carsTick)
}
