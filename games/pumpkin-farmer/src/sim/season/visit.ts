// A family's visit, first half: into the patch, picking, want bubbles and buying.
import { T } from "../tuning.js";
import { PLACES, aisleZ, nodeAt } from "../layout.js";
import * as traffic from "../traffic.js";
import { next } from "../rng.js";
import { fill, sum, own } from "../util.js";
import { fireNow } from "../events.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import type { Family, FamilyWant, CrowdEntry } from "../state.js";
import { beachSpot, browsing } from "./cars.js";
import { mod, needsWagon, newFamily, openWants } from "./crowd.js";
import {
  CAT,
  L,
  LARGE,
  S,
  SP,
  VT,
  moment,
  r3,
  u01,
  unlockLarge,
} from "./ctx.js";
import { fetchCar, nextDetour } from "./exit.js";
import { goldenFor } from "./incidents.js";
import { PICK_NEAR, near, pickX, walkTo } from "./paths.js";
import { park } from "./parking.js";

// ------------------------------------------------------------ a family's visit (design §7 state machine)
export function spawn(s: State, ctx: Ctx, entry: CrowdEntry, park: string) {
  const [m, i, sp, script] = entry,
    d = s.clock.day;
  const f = newFamily(s, d, i, sp, m, script);
  f.park = park;
  if (park === "sea") {
    // swimming in, then flumping up the beach to the patch
    const W = PLACES.sea,
      z = r3(W.z0 + u01(s.seed, s.clock.year, d, i, "sea") * (W.z1 - W.z0)),
      e = nodeAt("ae3");
    Object.assign(f, {
      state: "in",
      x: W.x,
      z,
      heading: -Math.PI / 2,
      t: 0,
      pi: 0,
      target: { x: e.x, z: e.z },
      path: [
        [W.edge, r3((z + W.up.z) / 2)],
        [W.up.x, W.up.z],
        [e.x, e.z],
      ],
    });
    s.season.families.push(f);
    s.season.day.arrived++;
    s.season.totals.families++;
    ctx.emit({ type: "season/arrive", id: f.id, species: sp, park });
    return;
  }
  // into their car, which joins the line coming out of the fog (the year's first family is already at the drop-off)
  const se = s.season,
    c = traffic.addCar(
      se,
      f,
      "drop",
      park === "beach" ? "beach" : "patch",
      script === "first" ? "stop" : "fog",
      park === "beach" ? beachSpot(se) : null,
    );
  Object.assign(f, traffic.carPos(c), {
    state: "car",
    car: c.id,
    t: 0,
    path: [],
    pi: 0,
  });
  s.season.families.push(f);
  s.season.day.arrived++;
  s.season.totals.families++;
  ctx.emit({ type: "season/arrive", id: f.id, species: sp, park });
  if (sp === "possum" && !script && next(f.rng) < CAT.possum_carpool.chance)
    fireNow(s, ctx, "possum_carpool", { id: f.id });
}

/**
 * Add one family to today's crowd right now (scripted moments, tests). opts: { species, park: 'lot'|'beach'|'shuttle'|'sea',
 * script: 'fox'|'possum'|null, i (the crowd index their dice come from) }. Returns the family (in its car, arriving).
 */
export function addFamily(
  s: State,
  ctx: Ctx,
  {
    species = "fox",
    park: lot = "lot",
    script = null,
    i = 900 + (s.season.seq % 50),
  } = {},
) {
  if (species === "seal") lot = "sea"; // seals always come by sea
  if (lot === "lot" || lot === "beach") park(s, ctx, lot);
  spawn(s, ctx, [s.clock.minute, i, species, script], lot);
  return s.season.families.at(-1);
}

// At the gate: first impressions, the field's variety, the weather, the parking, a wagon if they need one.
export function enterPatch(s: State, ctx: Ctx, f: Family) {
  if (s.season.day.firstBad) mod(f, "first", T.patch.fullness.firstSat);
  mod(f, "variety", patch.varietyBonus(s));
  if (s.weather.f > T.weather.effects.cosyF) mod(f, "cosy", S.sat.cosy);
  if (f.park === "beach")
    mod(f, "beach", f.species === "pelican" ? S.sat.beachPelican : S.sat.beach);
  if (f.park === "sea") mod(f, "sea", SP.seal.seaSat ?? 0);
  if (s.season.golden) goldenFor(f);
  if (f.species === "otter") raftUp(s, ctx, f);
  if (needsWagon(f)) {
    const W = s.season.wagons;
    if (W.free > 0) {
      W.free--;
      f.wagon = 1;
    } else f.noWagon = true;
  }
  nextRow(s, ctx, f);
}
// Sea otters raft: an otter family coming into the patch while another is still browsing takes her paw, so neither
// drifts off. Both get +raftSat; the first raft of a day gets a toast and a float over the pair.
function raftUp(s: State, ctx: Ctx, f: Family) {
  const o = s.season.families.find(
    (x) => x !== f && x.species === "otter" && !x.raft && browsing(x),
  );
  if (!o) return;
  f.raft = o.id;
  o.raft = f.id;
  mod(f, "raft", SP.otter.raftSat ?? 0);
  mod(o, "raft", SP.otter.raftSat ?? 0);
  ctx.emit({ type: "season/raft", a: f.id, b: o.id, x: o.x, z: o.z });
  const day = s.season.day;
  day.rafts = (day.rafts || 0) + 1;
  if (day.rafts === 1) {
    s.season.totals.raftDays = (s.season.totals.raftDays || 0) + 1;
    ctx.emit({ type: "toast", text: L.raft, cls: "good", icon: "sparkle" });
    moment(s, 20, L.moments.raft);
  }
  s.season.totals.rafts = (s.season.totals.rafts || 0) + 1;
}
export const pickTicks = (s: State, f: Family) => {
  const [a, b] = S.pickTicks;
  if (f.script === "first") return a;
  const cosy =
    s.weather.f > T.weather.effects.cosyF || s.weather.f > CAT.pea_soup.f
      ? CAT.pea_soup.linger
      : 1;
  return Math.round(
    (a + next(f.rng) * (b - a)) *
      (f.species === "possum" ? S.possumPick : 1) *
      cosy,
  );
};
const rowOpen = (s: State, r: number) =>
  s.patch.rows[r]?.open && !((s.season.closed[r] ?? 0) > s.clock.minute);
const inPuff = (s: State, x: number, z: number) =>
  s.season.puffs.some((p) =>
    near({ x, z }, p.x, p.z, CAT.skunk_startle.radius),
  );
// Pick the next row: weight = prime stock of what they want x fullness x front bonus; kids pull toward minis.
function chooseRow(s: State, f: Family) {
  const wants = openWants(f),
    kidsMini = wants.some((w) => w.kid && w.v === "mini");
  let best: number | null = null,
    total = 0;
  const opts: [number, number][] = [];
  s.patch.rows.forEach((_row, r) => {
    if (!rowOpen(s, r) || f.rows.includes(r) || inPuff(s, pickX(2), aisleZ(r)))
      return;
    let stock = 0;
    for (const w of wants) stock += patch.primeStock(s, r, w.v);
    if (!stock) return;
    const wgt =
      stock *
      Math.max(0.05, patch.fullness(s, r)) *
      (r < T.patch.fullness.frontRows ? T.patch.fullness.frontBonus : 1) *
      (kidsMini && patch.primeStock(s, r, "mini") > 0 ? 1.5 : 1);
    opts.push([r, wgt]);
    total += wgt;
  });
  if (!total) return null;
  let x = next(f.rng) * total;
  for (const [r, w] of opts) {
    x -= w;
    best = r;
    if (x < 0) break;
  }
  return best;
}
export function nextRow(s: State, ctx: Ctx, f: Family) {
  if (
    f.rows.length < (f.type === "seeker" ? SP.types.seeker.rows : S.maxRows) &&
    openWants(f).length
  ) {
    const r =
      f.script === "first"
        ? s.patch.rows.findIndex(
            (_row, i) =>
              rowOpen(s, i) &&
              openWants(f).some((w) => patch.primeStock(s, i, w.v)),
          )
        : chooseRow(s, f);
    if (r != null && r >= 0) {
      const k =
        f.script === "first"
          ? 1
          : (PICK_NEAR[Math.floor(next(f.rng) * PICK_NEAR.length)] ?? 0); // mostly near the path through the middle
      f.row = r;
      f.state = "walk";
      f.go = "row";
      walkTo(f, pickX(k), aisleZ(r), `p${r}_${k}`);
      return;
    }
  }
  if (wantBubble(s, ctx, f)) return;
  afterBrowse(s, ctx, f);
}
// What they want isn't anywhere in the field: the [?] bubble (once per family), right where they stand.
function wantBubble(s: State, ctx: Ctx, f: Family) {
  const missing = openWants(f).find((w) => !patch.rowsWithPrime(s, w.v).length);
  if (!missing || f.bubbled) return false;
  // only a [?] you could do something about: with nothing in the barn and nothing else to offer (a picked-clean field),
  // a tap target would be a dead end, so they just make do (polish wave: they piled up over the stand on bare Sundays)
  if (!f.script && !answerable(s, openWants(f)[0])) return false;
  f.bubbled = true;
  f.state = "want";
  showBubble(s, ctx, f, missing.v, "want");
  return true;
}
// Picking at a row: buy each open want this row has in prime (Premium makes some think twice; Perfect Seekers only buy
// from a row at least 60% full; a second large pumpkin needs a wagon).
export function pickAt(s: State, ctx: Ctx, f: Family) {
  const r = f.row,
    full = patch.fullness(s, r);
  f.rows.push(r);
  f.fulls.push(r3(full));
  const tier = s.season.tier,
    y = s.clock.year;
  let large = f.cart.filter((c) => unlockLarge(c.v) && !c.kid).length;
  for (const w of openWants(f)) {
    if (!patch.primeStock(s, r, w.v)) continue;
    if (f.type === "seeker" && full < SP.types.seeker.minFull) continue;
    if (!w.kid && large >= 1 && f.noWagon) {
      w.st = "nowagon";
      mod(f, "noWagon", S.sat.noWagon);
      showBubble(s, ctx, f, w.v, "wagon");
      s.season.totals.bind.wagons++;
      continue;
    }
    if (
      y >= S.tiers.fromYear &&
      tier === "premium" &&
      f.type !== "day" &&
      f.type !== "seeker" &&
      !patch.fadTolerance(s, w.v)
    ) {
      const no =
        f.type === "old" ? -SP.types.oldTimer.premium : -S.premium.chance;
      if (next(f.rng) < no) {
        w.st = "price";
        mod(f, "premium", w.kid ? S.sat.kidMiss : S.sat.adultMiss);
        continue;
      }
    }
    if (buy(s, ctx, f, r, w, w.v)) {
      if (!w.kid) large++;
    }
  }
  // a visiting kid grabs the row's shiny 20% of visits (it sells as a plain pumpkin)
  if (
    f.kids.some((k) => k.v) &&
    patch.shinyAt(s, r) &&
    next(f.rng) < CAT.shiny.kidGrab
  ) {
    if (patch.shinyGrab(s, ctx, r))
      ctx.emit({
        type: "toast",
        text: fill(L.kidShiny, { row: r + 1 }),
        cls: "warn",
        icon: "sparkle",
      });
  }
  if (!patch.primeStock(s, r) && !s.season.day.soldOut.includes(r)) {
    s.season.day.soldOut.push(r);
    if (s.clock.minute < 720 && r < 2)
      moment(s, 22, fill(L.moments.soldOut, { row: r + 1 }));
    // the whole field picked clean before noon: the Crier's "{FARM} SELLS OUT BY NOON" (design §9, score 50), once a year
    if (
      s.clock.minute < 720 &&
      !s.season.soldOutNoon &&
      s.patch.rows.every((row, i) => !row.open || !patch.primeStock(s, i))
    ) {
      s.season.soldOutNoon = s.clock.year;
      ctx.story("soldOut", 50, { day: s.clock.day });
    }
  }
}
export function buy(
  s: State,
  _ctx: Ctx,
  f: Family,
  r: number,
  w: FamilyWant,
  v: string,
  how = "got",
) {
  const out = { trucked: 0 };
  if (!patch.take(s, r, v, 1, { out })) return false;
  f.cart.push({ v, soft: false, tr: !!out.trucked, kid: w.kid });
  w.st = how;
  w.got = v;
  const kid = f.kids[w.k];
  if (w.kid && kid) kid.got = true;
  if (how === "got")
    mod(f, w.kid ? "kids" : "adult", w.kid ? S.sat.kid : S.sat.adult);
  else if (how === "sug") mod(f, "suggested", S.sat.suggested);
  else if (how === "sub") mod(f, "suggested", S.sat.alone);
  if (out.trucked) noticeTrucked(s, f);
  return true;
}
function noticeTrucked(_s: State, f: Family) {
  if (f.noticed) return;
  const Tk = T.patch.trucked,
    p =
      f.type === "old"
        ? SP.types.oldTimer.trucked
        : (own(
            {
              beaver: Tk.beaver,
              owl: Tk.owl,
              pelican: Tk.pelican,
            } satisfies Record<string, number>,
            f.species,
          ) ?? Tk.notice);
  if (next(f.rng) < p) {
    f.noticed = true;
    mod(f, "trucked", S.sat.trucked);
  }
}
export function afterPick(s: State, ctx: Ctx, f: Family) {
  const left = openWants(f);
  if (!left.length) return afterBrowse(s, ctx, f);
  // something they want exists somewhere else in the field: keep browsing
  if (
    left.some((w) =>
      patch
        .rowsWithPrime(s, w.v)
        .some((r) => !f.rows.includes(r) && rowOpen(s, r)),
    ) &&
    f.rows.length < (f.type === "seeker" ? SP.types.seeker.rows : S.maxRows)
  )
    return nextRow(s, ctx, f);
  // not in the field at all: the [?] bubble
  if (wantBubble(s, ctx, f)) return;
  afterBrowse(s, ctx, f);
}
// A want you can answer: "Fetch from barn" (the barn has it) or "Try ___" (another prime variety in the field, a large one
// for the grown-ups), the same choices the [?] chooser offers.
const answerable = (s: State, w: FamilyWant | undefined) =>
  !!w &&
  (patch.barnStock(s, w.v) > 0 ||
    Object.keys(VT).some(
      (v) =>
        v !== w.v &&
        (w.kid || own(VT, v)?.large) &&
        patch.rowsWithPrime(s, v).length,
    ));
function showBubble(s: State, ctx: Ctx, f: Family, v: string, kind: string) {
  f.bubble = {
    v,
    kind,
    t: kind === "wagon" ? S.noWagonTicks : S.bubbleTicks,
    held: 0,
    t0: s.clock.minute,
    looked: false,
  };
  ctx.emit({ type: "season/bubble", id: f.id, v, kind });
}
// Unanswered wants: substitute another large prime (50%), else soft fruit of the want at half price (50%), else go without.
export function settleWants(s: State, ctx: Ctx, f: Family) {
  for (const w of openWants(f)) {
    if (!w.kid || w.v !== "mini") {
      if (next(f.rng) < S.substitute) {
        const subs = LARGE.filter((v) => v !== w.v).flatMap((v) => {
          const rs = patch.rowsWithPrime(s, v);
          return rs.length ? [{ v, rs }] : [];
        });
        if (subs.length) {
          const sub = subs[Math.floor(next(f.rng) * subs.length)],
            r0 = sub?.rs[0];
          if (sub && r0 !== undefined && buy(s, ctx, f, r0, w, sub.v, "sub"))
            continue;
        } // a substitute is still a sale: not a lost one
      }
    }
    if (next(f.rng) < S.softInstead) {
      const r = s.patch.rows.findIndex((row) => (row.by[w.v]?.soft ?? 0) > 0);
      if (r >= 0 && patch.take(s, r, w.v, 1, { soft: true })) {
        f.cart.push({ v: w.v, soft: true, tr: false, kid: w.kid });
        w.st = "soft";
        w.got = w.v;
        const kid = f.kids[w.k];
        if (w.kid && kid) kid.got = true;
        mod(f, "soft", S.sat.soft);
        s.season.totals.bind.supply += 0.5;
        continue; // half a sale lost
      }
    }
    w.st = "none";
    patch.noteUnmet(s, w.v, 1);
    mod(
      f,
      w.kid ? "kidsMiss" : "unmet",
      w.kid ? S.sat.kidMiss : S.sat.adultMiss,
    );
    s.season.totals.bind.supply++;
  }
}
export function afterBrowse(s: State, ctx: Ctx, f: Family) {
  settleWants(s, ctx, f);
  if (f.park === "beach") fetchCar(s, f); // it's a long way round from the sand: off it goes, to wait in the fog
  if (f.bubble?.kind === "want") f.bubble = null;
  // how the rows looked: full rows +5, bare ones -8 (Photo Families want half full)
  if (f.fulls.length) {
    const m = sum(f.fulls) / f.fulls.length,
      bad = f.type === "photo" ? SP.types.photo.minFull : T.patch.fullness.bad;
    if (m >= T.patch.fullness.good) mod(f, "full", T.patch.fullness.goodSat);
    else if (m < bad) mod(f, "thin", T.patch.fullness.badSat);
  }
  // done in the back rows, right beside her: half of them wander over to see the giant (once, and not at closing)
  if (
    !f.near &&
    f.rows.length &&
    (f.rows.at(-1) ?? -1) >= S.detour.nearRow &&
    !f.dets.includes("giant") &&
    s.clock.minute < S.closing
  ) {
    f.near = true;
    if (next(f.rng) < S.detour.giantNear) f.dets.unshift("giant");
  }
  nextDetour(s, ctx, f);
}
