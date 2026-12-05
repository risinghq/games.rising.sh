// The family state machine: one tick per state, the queue tick and the walk-off.
import * as traffic from "../traffic.js";
import { fill, own } from "../util.js";
import { SPECIES as NAMES } from "../story.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import type { Family } from "../state.js";
import { atSea, carOf, gone } from "./cars.js";
import { finish } from "./checkout.js";
import { mod } from "./crowd.js";
import { L, ROAD_B0, S, SP, r3 } from "./ctx.js";
import { DETOUR, atDetour, joinQueue, leave, nextDetour } from "./exit.js";
import { startStep } from "./farmer.js";
import { near, queueSpot, step } from "./paths.js";
import {
  afterBrowse,
  afterPick,
  enterPatch,
  pickAt,
  pickTicks,
} from "./visit.js";

// One family, one tick: a small handler per state (rare states never disturb the common ones' compiled code).
const STATE_TICK: Record<string, (s: State, ctx: Ctx, f: Family) => void> = {
  car() {}, // riding: carsTick moves them with their car
  in(s: State, ctx: Ctx, f: Family) {
    if (step(f, f.spd * (atSea(f) ? (SP.seal.swim ?? 1) : 1.15)))
      enterPatch(s, ctx, f);
  }, // a skip in their step
  walk(s: State, ctx: Ctx, f: Family) {
    if (!step(f, f.spd)) return;
    if (f.go === "row") {
      f.state = "pick";
      f.t = pickTicks(s, f);
    } else if (f.go && own(DETOUR, f.go)) atDetour(s, ctx, f, f.go);
  },
  pick(s: State, ctx: Ctx, f: Family) {
    if (--f.t <= 0) {
      pickAt(s, ctx, f);
      if (f.state === "pick") afterPick(s, ctx, f);
    }
  },
  want(s: State, ctx: Ctx, f: Family) {
    const b = f.bubble;
    if (!b) {
      afterBrowse(s, ctx, f);
      return;
    }
    if (answering(s, f)) {
      // your farmer is on the way: they wait, but not forever
      if (--b.held <= 0) {
        s.season.farmer.tasks = s.season.farmer.tasks.filter(
          (t) => t.fam !== f.id,
        );
        startStep(s, ctx);
        afterBrowse(s, ctx, f);
      }
      return;
    }
    if (--b.t <= 0) afterBrowse(s, ctx, f);
  },
  gawk(s: State, ctx: Ctx, f: Family) {
    if (--f.t <= 0) nextDetour(s, ctx, f);
  },
  maze(s: State, ctx: Ctx, f: Family) {
    if (--f.t <= 0) nextDetour(s, ctx, f);
  },
  fort(s: State, ctx: Ctx, f: Family) {
    if (--f.t <= 0) nextDetour(s, ctx, f);
  },
  toddler() {}, // posing: the toddler event moves them on
  whale(_s: State, _ctx: Ctx, f: Family) {
    step(f, f.spd);
  },
  toQueue(s: State, ctx: Ctx, f: Family) {
    const p = queueSpot(s.season.queue.length); // the back of the line moves up as folks are served
    const x = r3(p.x),
      z = r3(p.z),
      n = f.path.length;
    const last = f.path[n - 1];
    if (f.pi < n && last && (last[0] !== x || last[1] !== z))
      f.path[n - 1] = [x, z];
    if (step(f, f.spd) || near(f, p.x, p.z, 0.3)) joinQueue(s, ctx, f);
  },
  queue(s: State, ctx: Ctx, f: Family) {
    queueTick(s, ctx, f);
  },
  out(s: State, ctx: Ctx, f: Family) {
    // out to the verge, and along it to their car's door
    if (f.go === "sea") {
      if (step(f, f.spd * (atSea(f) ? (SP.seal.swim ?? 1) : 1))) {
        ctx.emit({ type: "season/splash", id: f.id, x: f.x, z: f.z });
        gone(s, ctx, f);
      }
      return;
    }
    toDoor(s, f);
    if (step(f, f.spd)) f.state = "curb";
  },
  curb(s: State, _ctx: Ctx, f: Family) {
    if (toDoor(s, f)) f.state = "out";
  }, // waiting there for it
};
// Their car is at the pick-up, or waiting its turn on the stand's side a few steps from it: along the verge to its door
// (once they're on the stand's side of the road), following it as it moves up. True when they set off (again).
function toDoor(s: State, f: Family) {
  const c = carOf(s, f);
  if (
    !c ||
    c.k !== "fetch" ||
    c.r !== "stand" ||
    c.q >= 0 ||
    f.z > ROAD_B0 - 0.05 ||
    !traffic.nearPickup(c)
  )
    return false;
  const d = traffic.doorOf(c),
    x = r3(d.x),
    z = r3(d.z);
  if (f.go === "door" && f.target && Math.abs(f.target.x - x) < 0.05)
    return false;
  f.go = "door";
  f.path = [[x, z]];
  f.pi = 0;
  f.target = { x, z };
  return true;
}
export function famTick(s: State, ctx: Ctx, f: Family) {
  const fn = own(STATE_TICK, f.state);
  if (fn) fn(s, ctx, f);
  if (f.bubble !== null && f.bubble.kind === "wagon" && --f.bubble.t <= 0)
    f.bubble = null;
  if (
    s.clock.minute >= S.closing &&
    CLOSING.has(f.state) &&
    !(f.state === "want" && answering(s, f))
  ) {
    f.dets = [];
    afterBrowse(s, ctx, f);
  }
}
const CLOSING = new Set(["walk", "pick", "gawk", "maze", "fort", "want"]);
export const answering = (s: State, f: Family) =>
  s.season.farmer.tasks.some(
    (t) => t.fam === f.id && (t.k === "fetch" || t.k === "try"),
  );
function queueTick(s: State, ctx: Ctx, f: Family) {
  const i = s.season.queue.indexOf(f.id),
    p = queueSpot(Math.max(0, i));
  // the line moved up: still on the way in, keep the route and just change where it ends
  if (!f.target || f.target.x !== r3(p.x) || f.target.z !== r3(p.z)) {
    f.target = { x: r3(p.x), z: r3(p.z) };
    if (f.pi < f.path.length - 1)
      f.path[f.path.length - 1] = [f.target.x, f.target.z];
    else {
      f.path = [[f.target.x, f.target.z]];
      f.pi = 0;
    }
  }
  step(f, f.spd);
  if (i === 0 && f.fort === 2) f.fort = 3; // at the front: the kits come down from the fort
  if (i === 0 && near(f, p.x, p.z, 0.1)) f.heading = 3.14; // face the counter
  f.wait++;
  if (s.season.whale) return; // everybody's watching the whale
  if (f.wait > f.pat) {
    if (f.species === "possum" && !f.dead) {
      // she keels over and plays dead for another full patience
      f.dead = true;
      f.pat += Math.round(S.queue.patience * SP.possum.patience);
      ctx.emit({ type: "toast", text: L.playDead, cls: "warn", icon: "stand" });
      return;
    }
    walkOff(s, ctx, f);
  }
}
// Queue patience ran out: they drop their pumpkins (Gran puts them back in the barn) and give 1 star.
function walkOff(s: State, ctx: Ctx, f: Family) {
  for (const c of f.cart)
    s.patch.barnLots.push({
      v: c.v,
      n: 1,
      age: 0,
      st: c.soft ? "soft" : "prime",
      sa: 0,
      tr: c.tr,
    });
  patch.refreshRows(s);
  f.cart = [];
  mod(f, "walkoff", -100);
  s.season.day.walkoffs++;
  s.season.totals.walkoffs++;
  s.season.totals.bind.checkout++;
  finish(s, ctx, f, 1);
  ctx.emit({ type: "season/walkoff", id: f.id, x: f.x, z: f.z });
  ctx.emit({
    type: "toast",
    text: fill(L.walkoff, { many: own(NAMES, f.species)?.many ?? f.species }),
    cls: "bad",
    icon: "stand",
  });
  leave(s, ctx, f);
}
