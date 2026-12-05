// Visitor generation (design §7): how many families come, when, who they are and what they want.
import { T } from "../tuning.js";
import { weekendMult, OPEN, GATE_CLOSE } from "../calendar.js";
import type { Rng } from "../rng.js";
import { makeRng, next, pick, weighted } from "../rng.js";
import { clamp, hash32, sum, own } from "../util.js";
import { has } from "../economy.js";
import * as patch from "../patch.js";
import * as giant from "../giant.js";
import type { State } from "../types.js";
import type { Family, FamilyWant, FamilyKid, CrowdEntry } from "../state.js";
import {
  CAT,
  D,
  LARGE,
  S,
  SP,
  SPECIES,
  Y1,
  isWeekend,
  perTick,
  spec,
  u01,
  unlockYear,
  weekendIndex,
} from "./ctx.js";

// ------------------------------------------------------------ visitor generation (design §7)
export const baseY = (s: State) =>
  S.base * (1 + S.growth * (Math.min(s.clock.year, S.capYear) - 1));
/** N_day (weekend) or the weekday trickle for day d, before rounding. Weather comes from Marlene's real day. */
export function expectedFamilies(s: State, d = s.clock.day) {
  const w = s.weather.days[d] || s.weather,
    rep = S.rep[0] + S.rep[1] * s.rep.R;
  const wx =
    (S.wx.base - S.wx.fog * w.f) *
    (w.heat ? S.wx.heat : 1) *
    (w.rain ? S.wx.rain : 1);
  if (!isWeekend(d)) return S.weekday * baseY(s) * rep * wx;
  const buzz = 1 + clamp(s.rep.buzz || 0, S.buzz[0], S.buzz[1]);
  const mkt =
    (s.season.radioW === weekendIndex(d) ? T.shop.radio.arrivals : 1) *
    (has(s, "billboard") ? T.shop.billboard.arrivals : 1);
  const riv =
    (s.season.next.backfire === d ? CAT.big_tom_backfire.arrivals : 1) *
    (s.clock.year >= S.parkingLotPatch.fromYear
      ? S.parkingLotPatch.arrivals
      : 1);
  const ev =
    (w.f > CAT.pea_soup.f ? CAT.pea_soup.arrivals : 1) *
    (s.season.next.viral === d ? CAT.viral.arrivals : 1);
  return baseY(s) * rep * weekendMult(d) * wx * buzz * mkt * riv * ev;
}
// Arrival minute: hourly weights spread over 9:00-16:00; owls only from 15:00.
let HOURLY_SUM: number | null = null;
function arrivalMinute(sp: string, u: number) {
  const owlFrom = SP.owl.from ?? 0;
  if (sp === "owl") return owlFrom + Math.floor(u * (GATE_CLOSE - owlFrom));
  const w = S.hourly,
    slot = (GATE_CLOSE - OPEN) / w.length;
  let x = u * (HOURLY_SUM ??= sum(w));
  for (let h = 0; h < w.length; h++) {
    const wh = w[h] ?? 0;
    if (x < wh) return OPEN + Math.floor((h + x / wh) * slot);
    x -= wh;
  }
  return GATE_CLOSE - 1;
}
// The day's families are pre-drawn by index (species, arrival time, everything about them), so N only decides how
// many come: every bot faces the same crowd (common random numbers) and nobody can reroll a family.
export function planDay(s: State) {
  const d = s.clock.day,
    y = s.clock.year,
    day = s.season.day;
  const n = Math.min(
    S.candidates,
    Math.floor(expectedFamilies(s, d) + u01(s.seed, y, d, "n")),
  );
  const sched: CrowdEntry[] = [];
  for (let i = 0; i < n; i++) {
    const sp = SPECIES[Math.floor(u01(s.seed, y, d, i, "sp") * SPECIES.length)];
    if (!sp) continue;
    sched.push([arrivalMinute(sp, u01(s.seed, y, d, i, "t")), i, sp]);
  }
  // year-1 lessons need a particular family early in the day. The very first one is already at the curb when the gate
  // opens, so "Ring up the queue" has someone to ring up a few seconds after Gran says it.
  if (y === 1 && d === D(Y1.ringUp))
    sched.push([OPEN, 997, S.scripted.first, "first"]);
  if (y === 1 && d === D(Y1.wants))
    sched.push([S.scripted.foxAt, 999, "fox", "fox"]);
  if (y === 1 && d === D(Y1.pins))
    sched.push([S.scripted.possumAt, 998, "possum", "possum"]);
  sched.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  Object.assign(day, { n, sched, ptr: 0 });
  const w = s.weather;
  day.golden =
    !!w.heat ||
    (w.f < CAT.golden_hour.f &&
      u01(s.seed, y, d, "golden") < CAT.golden_hour.chance);
  day.firstBad = patch.firstImpressionBad(s);
}

// ------------------------------------------------------------ families: who they are and what they want
export function newFamily(
  s: State,
  d: number,
  i: number,
  sp: string,
  minute: number,
  script: string | null | undefined,
): Family {
  const y = s.clock.year,
    r = makeRng(hash32(s.seed, y, d, i, "fam")),
    TY = SP.types,
    W = SP.wants;
  let type = "regular";
  if (script === "fox") type = "regular";
  else if (s.weather.heat && next(r) < TY.dayTripper.share) type = "day";
  else if (next(r) < (sp === "fox" ? TY.photo.fox : TY.photo.share))
    type = "photo";
  else if (y >= TY.seeker.fromYear && next(r) < TY.seeker.share)
    type = "seeker";
  else if (
    y >= TY.oldTimer.fromYear &&
    next(r) < (own(TY.oldTimer, sp) ?? TY.oldTimer.share)
  )
    type = "old";
  const wants: FamilyWant[] = [];
  const large = LARGE.filter((v) => unlockYear(v) <= y);
  const nAdult =
    script === "first"
      ? 1
      : type === "day"
        ? TY.dayTripper.large
        : next(r) < W.adultLarge
          ? type === "seeker" || next(r) >= W.two
            ? 1
            : 2
          : 0;
  for (let k = 0; k < nAdult; k++)
    wants.push({
      v: script === "fox" ? "white" : adultVariety(s, r, sp, type, large),
      kid: false,
      k: -1,
      st: "open",
      got: null,
    });
  const kids: FamilyKid[] = [];
  const sps = spec(sp);
  for (let k = 0; k < (sps.kids ?? 2); k++) {
    // a sea otter has the one pup, on her chest
    let v: string | null = null;
    if (next(r) < (sps.kidMini ?? W.kidMini)) v = "mini";
    if (v && y >= W.weirdFromYear && next(r) < W.weird)
      v =
        pick(
          r,
          ["warty", "white"].filter((x) => unlockYear(x) <= y),
        ) || "mini";
    if (script) v = script === "possum" ? "mini" : null;
    kids.push({ v, got: false, hop: 0 });
    if (v) wants.push({ v, kid: true, k, st: "open", got: null });
  }
  const dets: string[] = [];
  if (next(r) < S.detour.maze) dets.push("maze");
  if (
    next(r) <
    (type === "photo"
      ? S.detour.giantPhoto
      : S.detour.giant * giant.crierEffects(s).gawkMul)
  )
    dets.push("giant");
  if (script === "first") dets.length = 0; // straight to the front row and back to the till
  const fort =
    sp !== "possum" &&
    next(r) < (sp === "raccoon" ? S.fort.raccoon : S.fort.others)
      ? 1
      : 0; // kits up the hay fort while mom queues
  return {
    id: ++s.season.seq,
    species: sp,
    type,
    state: "in",
    x: 0,
    z: 0,
    heading: Math.PI / 2,
    path: [],
    pi: 0,
    target: null,
    spd: perTick(S.walk * sps.walk),
    wants,
    kids,
    want: wants[0]?.v || null,
    bubble: null,
    cart: [],
    sat: S.sat.start,
    why: {},
    rows: [],
    fulls: [],
    t: 0,
    wait: 0,
    pat: 0,
    park: "lot",
    wagon: 0,
    noWagon: false,
    dets,
    rng: r,
    arr: minute,
    script: script || null,
    joey: false,
    carpool: false,
    raft: 0,
    dead: false,
    golden: false,
    bubbled: false,
    fort,
    near: false,
    kerb: false,
    // set later in the visit; declared here so every family shares one object shape (fast, stable property access)
    car: null,
    go: null,
    row: -1,
    noticed: false,
    stars: 0,
    resume: null,
  };
}
function adultVariety(
  s: State,
  r: Rng,
  sp: string,
  type: string,
  large: string[],
): string {
  if (s.clock.year === 1) return "classic";
  const pr = spec(sp).prefs,
    tw: Record<string, number> = type === "photo" ? SP.types.photo.weights : {};
  return (
    weighted(
      r,
      large.map((v): [string, number] => [
        v,
        (pr[v] ?? 1) * (tw[v] ?? 1) * patch.fadMul(s, v),
      ]),
    ) ?? "classic"
  );
}
export const openWants = (f: Family) => f.wants.filter((w) => w.st === "open");
export const needsWagon = (f: Family) =>
  !spec(f.species).noWagon && f.wants.filter((w) => !w.kid).length >= 2; // a pouch; a nose
// satisfaction: one place, so reviews can name the dominant cause
export function mod(f: Family, cause: string, delta: number) {
  if (!delta) return;
  f.sat += delta;
  f.why[cause] = (f.why[cause] || 0) + delta;
}
