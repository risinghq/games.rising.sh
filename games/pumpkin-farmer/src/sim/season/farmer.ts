// Your farmer: attention is the resource. Tasks, steps, hauling, and answering want bubbles.
import { aisleZ, nodeAt } from "../layout.js";
import { next } from "../rng.js";
import { fill, own } from "../util.js";
import { SPECIES as NAMES } from "../story.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import type { SeasonFarmerTask } from "../state.js";
import { LEAVING } from "./cars.js";
import { mod, openWants } from "./crowd.js";
import { HAUL, L, S, SPRINT, moment, vname } from "./ctx.js";
import { applyLever, chaseArrive, eventSpot } from "./incidents.js";
import { FARMER_SPOTS, near, rowSpot, step, walkTo } from "./paths.js";
import { famById } from "./state.js";
import { afterBrowse, buy } from "./visit.js";

// ------------------------------------------------------------ your farmer (attention is the resource)
// Tasks are plain data: { k, step, wait, ...args }. STEPS lists each kind's legs: moves ('to:*'), waits ('wait:*')
// and actions. A task resolves on arrival; anything you're away from keeps running at its automatic rate.
const STEPS: Record<string, string[]> = {
  go: ["to:dest"],
  restock: ["to:barn", "wait:load", "to:rowEnd", "restock"],
  cut: ["to:row", "wait:cut", "cut"],
  fetch: ["to:barn", "to:fam", "fetch"],
  try: ["to:fam", "try"],
  stray: ["to:stray", "stray"],
  lever: ["to:lot", "lever"],
  chase: ["to:event", "chase"],
  treat: ["to:giant", "wait:treat", "treat"],
};
const MAX_TASKS = 4;
function legTarget(s: State, t: SeasonFarmerTask, leg: string) {
  const what = leg.slice(3);
  if (what === "dest")
    return t.to === "row" || t.to === "patch"
      ? rowSpot(t.row ?? 0)
      : t.to
        ? (own(FARMER_SPOTS, t.to) ?? null)
        : null;
  if (what === "barn") return FARMER_SPOTS.barn;
  if (what === "lot") return FARMER_SPOTS.lot;
  if (what === "giant") return FARMER_SPOTS.giant;
  if (what === "row") {
    if (t.row == null) t.row = restockRow(s);
    return t.row == null ? null : rowSpot(t.row);
  }
  // the wagon pulls up at the row's west end, on the path beside it, and the fruit go in from there
  if (what === "rowEnd") {
    if (t.row == null) t.row = frontRestockRow(s);
    return t.row == null ? null : { x: nodeAt("aw0").x, z: aisleZ(t.row) };
  }
  if (what === "fam") {
    const f = famById(s, t.fam);
    return f ? { x: f.x, z: f.z } : null;
  }
  if (what === "stray")
    return s.season.wagons.strays.find((w) => w.id === t.id) || null;
  if (what === "event") return eventSpot(s, t.ev);
  return null;
}
export function startStep(s: State, ctx: Ctx) {
  const F = s.season.farmer;
  for (let guard = 0; guard < 8; guard++) {
    const t = F.tasks[0];
    if (!t) {
      F.busy = false;
      F.target = null;
      F.since = s.clock.minute;
      return;
    }
    F.busy = true;
    const leg = own(STEPS, t.k)?.[t.step];
    if (leg === undefined) {
      // done: where did we end up?
      F.tasks.shift();
      if (t.k === "go") F.at = t.to === "row" ? "patch" : t.to;
      else if (near(F, FARMER_SPOTS.stand.x, FARMER_SPOTS.stand.z, 0.5))
        F.at = "stand";
      ctx.emit({ type: "season/task", k: t.k, state: "done" });
      continue;
    }
    if (leg.startsWith("to:")) {
      const p = legTarget(s, t, leg);
      if (!p) {
        F.tasks.shift();
        continue;
      } // the family left, the stray was picked up...
      F.at = null;
      walkTo(F, p.x, p.z);
      return;
    }
    if (leg.startsWith("wait:")) {
      const what = leg.slice(5);
      if (what === "load" && !patch.barnStock(s)) {
        ctx.emit({
          type: "toast",
          text: L.loadEmpty,
          cls: "warn",
          icon: "barn",
        });
        F.tasks.shift();
        continue;
      }
      t.wait =
        what === "load"
          ? S.actions.restockLoad
          : what === "cut"
            ? S.actions.cutTicks
            : what === "treat"
              ? S.actions.treatTicks
              : 1;
      if (what === "load") {
        F.carry = "wagon";
        ctx.emit({
          type: "season/load",
          n: Math.min(S.actions.restockN, patch.barnStock(s)),
        });
      }
      return;
    }
    act(s, ctx, t, leg);
    if (F.tasks[0] === t && t.wait > 0) return; // the action started a wait of its own (posing)
    if (F.tasks[0] === t) t.step++;
  }
}
export function farmerTick(s: State, ctx: Ctx) {
  const F = s.season.farmer,
    t = F.tasks[0];
  if (!t) {
    F.busy = false;
    return;
  }
  if (t.wait > 0) {
    if (--t.wait <= 0) {
      t.wait = 0;
      t.step++;
      startStep(s, ctx);
    }
    return;
  }
  // chasing something that moves (a family): re-aim when it has wandered off
  if (own(STEPS, t.k)?.[t.step] === "to:fam") {
    const f = famById(s, t.fam);
    if (!f) {
      F.tasks.shift();
      startStep(s, ctx);
      return;
    }
    if (!near(f, F.target?.x ?? f.x, F.target?.z ?? f.z, 1))
      walkTo(F, f.x, f.z);
  }
  const there = step(F, F.carry === "wagon" ? HAUL : SPRINT);
  collectStrays(s, ctx);
  if (there) {
    t.step++;
    startStep(s, ctx);
  }
}
function collectStrays(s: State, ctx: Ctx) {
  const F = s.season.farmer,
    W = s.season.wagons;
  const got = W.strays.filter((w) => near(F, w.x, w.z, S.strayRadius));
  if (!got.length) return;
  W.strays = W.strays.filter((w) => !got.includes(w));
  W.free += got.length;
  ctx.emit({ type: "toast", text: L.strayBack, cls: "good", icon: "stand" });
  ctx.emit({ type: "sound", name: "plink", pitch: 1.2 });
  if (!W.strays.some((w) => w.lesson)) ctx.goalDone("wagons");
}
export function restockRow(s: State) {
  // the emptiest front row (rows 1-2 first), else the emptiest row
  let best: number | null = null,
    bf = Infinity;
  s.patch.rows.forEach((row, r) => {
    if (!row.open) return;
    const f = patch.fullness(s, r) + (r < 2 ? -0.25 : 0) + r * 0.001;
    if (f < bf && patch.fullness(s, r) < 1) {
      bf = f;
      best = r;
    }
  });
  return best;
}
/** The row your farmer's restock wagon is bound for (the camera frames the haul as it is loaded), or null. */
export function haulRow(s: State) {
  const t = s.season.farmer.tasks[0];
  return t?.k === "restock" ? (t.row ?? frontRestockRow(s)) : null;
}
// "Restock" with no row picked (design §7: the emptiest front row): the emptiest of the three rows by the lane that has
// room, else the emptiest row anywhere. A row's own Restock button picks that row.
export function frontRestockRow(s: State) {
  let best: number | null = null,
    bf = Infinity;
  for (let r = 0; r < 3; r++) {
    const row = s.patch.rows[r];
    if (!row?.open) continue;
    const f = patch.fullness(s, r);
    if (f < 0.9 && f < bf) {
      bf = f;
      best = r;
    }
  }
  return best ?? restockRow(s);
}
function act(s: State, ctx: Ctx, t: SeasonFarmerTask, leg: string) {
  const F = s.season.farmer;
  switch (leg) {
    case "restock": {
      F.carry = null;
      const row = t.row,
        n = row === null ? 0 : patch.restockRow(s, row, S.actions.restockN);
      if (row !== null && n) {
        ctx.emit({ type: "patch/restock", row, n, by: "farmer" });
        ctx.goalDone("restock");
      } else
        ctx.emit({
          type: "toast",
          text: patch.barnStock(s) ? "That row is full." : L.loadEmpty,
          cls: "warn",
          icon: "barn",
        });
      F.at = "patch";
      break;
    }
    case "cut": {
      const row = t.row,
        n = row === null ? 0 : patch.cutToBarn(s, row);
      if (row !== null && n) {
        ctx.emit({ type: "patch/cut", row, n });
        ctx.emit({
          type: "toast",
          text: fill(patch.PATCH_LINES.toast.cut, { n }),
          cls: "good",
          icon: "barn",
        });
      }
      F.at = "patch";
      break;
    }
    case "fetch":
    case "try":
      answerArrive(s, ctx, t);
      break;
    case "stray":
      collectStrays(s, ctx);
      break;
    case "lever":
      if (t.id !== null) applyLever(s, ctx, t.id, t.on);
      F.at = "lot";
      break;
    case "chase":
      chaseArrive(s, ctx, t);
      break;
    case "treat": {
      const g = ctx.mod("giant").default.actions["giant/treat"];
      const r = g(s, { type: "giant/treat", plot: t.plot ?? 1 }, ctx);
      if (r && !r.ok && r.reason)
        ctx.emit({ type: "toast", text: r.reason, cls: "warn" });
      F.at = "giant";
      break;
    }
  }
}
// Every task has the same fields (one object shape); unused ones stay null.
export type TaskArgs = Partial<Omit<SeasonFarmerTask, "step" | "wait">> & {
  k: string;
};
function taskOf(a: TaskArgs): SeasonFarmerTask {
  return {
    k: a.k,
    to: a.to ?? null,
    row: a.row ?? null,
    fam: a.fam ?? null,
    want: a.want ?? null,
    v: a.v ?? null,
    id: a.id ?? null,
    on: a.on ?? null,
    ev: a.ev ?? null,
    plot: a.plot ?? null,
    step: 0,
    wait: 0,
  };
}
export function addTask(s: State, ctx: Ctx, a: TaskArgs) {
  const F = s.season.farmer,
    t = taskOf(a);
  if (t.k === "go") {
    // a new destination replaces any trip that is only a trip
    F.tasks = F.tasks.filter((x) => x.k !== "go");
    if (F.tasks.length && F.tasks[0]?.k !== "go") {
      F.tasks.push(t);
      return true;
    }
    F.tasks.unshift(t);
    startStep(s, ctx);
    return true;
  }
  if (F.tasks.length >= MAX_TASKS) return false;
  // don't stack the same errand twice
  if (
    F.tasks.some(
      (x) =>
        x.k === t.k &&
        x.fam === t.fam &&
        x.id === t.id &&
        x.ev === t.ev &&
        x.row === t.row &&
        t.k !== "restock",
    )
  )
    return false;
  const idle = !F.tasks.length || F.tasks[0]?.k === "go";
  if (idle) F.tasks = F.tasks.filter((x) => x.k !== "go");
  F.tasks.push(t);
  if (idle) startStep(s, ctx);
  return true;
}

// ------------------------------------------------------------ want bubbles: Fetch from barn, or Try ___
function answerArrive(s: State, ctx: Ctx, t: SeasonFarmerTask) {
  const f = famById(s, t.fam);
  if (
    !f ||
    LEAVING.has(f.state) ||
    f.state === "queue" ||
    f.state === "toQueue"
  )
    return;
  const w = openWants(f).find((x) => x.v === t.want) || openWants(f)[0];
  if (!w) return;
  if (t.k === "fetch") {
    if (!patch.barnTake(s, w.v, 1)) {
      ctx.emit({
        type: "toast",
        text: fill(L.noBarn, { variety: vname(w.v) }),
        cls: "warn",
        icon: "barn",
      });
      return;
    }
    f.cart.push({ v: w.v, soft: false, tr: false, kid: w.kid });
    w.st = "got";
    w.got = w.v;
    const kid = f.kids[w.k];
    if (w.kid && kid) kid.got = true;
    mod(f, "fetch", w.kid ? S.sat.kid : S.actions.fetchSat);
    s.season.day.fetches++;
    s.season.totals.fetched++;
    moment(
      s,
      18,
      fill(L.moments.fetch, { many: own(NAMES, f.species)?.many ?? f.species }),
    );
    ctx.emit({
      type: "season/answer",
      id: f.id,
      ok: true,
      how: "fetch",
      v: w.v,
      x: f.x,
      z: f.z,
    });
    ctx.emit({ type: "toast", text: L.fetched, cls: "good", icon: "barn" });
    f.kids.forEach((k) => {
      k.hop = 1;
    });
  } else {
    const tv = t.v,
      rs = patch.rowsWithPrime(s, tv);
    const r0 = rs[0];
    const p =
      f.script === "fox"
        ? 1
        : f.type === "regular"
          ? S.actions.tryRegular
          : S.actions.tryAccept;
    if (
      r0 !== undefined &&
      tv &&
      next(f.rng) < p &&
      buy(s, ctx, f, r0, w, tv, "sug")
    ) {
      ctx.emit({
        type: "season/answer",
        id: f.id,
        ok: true,
        how: "try",
        v: tv,
        x: f.x,
        z: f.z,
      });
      ctx.emit({
        type: "toast",
        text: fill(L.tryYes, { variety: vname(tv) }),
        cls: "good",
        icon: "pumpkin",
      });
    } else {
      ctx.emit({
        type: "season/answer",
        id: f.id,
        ok: false,
        how: "try",
        v: tv ?? "",
      });
      ctx.emit({
        type: "toast",
        text: fill(L.tryNo, { want: vname(w.v) }),
        cls: "warn",
        icon: "pumpkin",
      });
    }
  }
  ctx.goalDone("wants");
  f.bubble = null;
  afterBrowse(s, ctx, f);
}
