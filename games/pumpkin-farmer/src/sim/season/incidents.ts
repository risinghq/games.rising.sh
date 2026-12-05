// Traffic levers and the events that need your farmer: chase, goat, lost joey, viral moments.
import { PLACES, HIDEOUTS, aisleZ } from "../layout.js";
import { next } from "../rng.js";
import { clamp, round3, fill, own } from "../util.js";
import { activate, deactivate, getActive, fireNow } from "../events.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import type { EventsActive, SeasonFarmerTask, Family } from "../state.js";
import { LEAVING } from "./cars.js";
import { mod } from "./crowd.js";
import { CAT, L, S, SP, moment, r3, weekendIndex } from "./ctx.js";
import { FARMER_SPOTS } from "./paths.js";
import { syncParking } from "./parking.js";
import { famById } from "./state.js";

// ------------------------------------------------------------ traffic levers
export function applyLever(s: State, ctx: Ctx, id: string, on: boolean | null) {
  const se = s.season;
  if (id === "beach") {
    se.parking.beachOpen = on ?? !se.parking.beachOpen;
    ctx.emit({
      type: "toast",
      text: se.parking.beachOpen ? L.beachOpen : L.beachClosed,
      cls: "good",
      icon: "lot",
    });
    if (se.parking.beachOpen) ctx.goalDone("route46");
  } else if (id === "gran") {
    se.gran.direct = on ?? !se.gran.direct;
    se.gran.t = 0;
    ctx.emit({
      type: "toast",
      text: se.gran.direct ? L.granDirect : L.granBack,
      cls: "good",
      icon: "lot",
    });
    ctx.emit({ type: "cast", who: "gran", act: "wave" });
  }
  syncParking(s);
  ctx.emit({
    type: "season/lever",
    id,
    on: id === "beach" ? se.parking.beachOpen : se.gran.direct,
  });
}

// ------------------------------------------------------------ events that need your farmer (design §10)
export const HIDE = Object.keys(HIDEOUTS);
export function eventSpot(s: State, ev: string | null) {
  if (ev === null) return null;
  const a = getActive(s, ev);
  if (ev === "goat")
    return s.season.goat ? { x: s.season.goat.x, z: s.season.goat.z } : null;
  if (ev === "toddler_giant") return a ? FARMER_SPOTS.giant : null;
  if (ev === "dez_wanders")
    return a ? { x: PLACES.hayfort.x + 0.8, z: PLACES.hayfort.z + 1.2 } : null;
  return a && a.x !== undefined && a.z !== undefined
    ? { x: a.x, z: a.z }
    : null;
}
export function chaseArrive(s: State, ctx: Ctx, t: SeasonFarmerTask) {
  const C = CAT;
  if (t.ev === "goat") {
    const g = s.season.goat;
    if (!g) return;
    g.shoo++;
    if (g.shoo >= C.goat.taps) return goatLeaves(s, ctx);
    ctx.emit({
      type: "toast",
      text: L.goatShoo[g.shoo % L.goatShoo.length] ?? "",
      cls: "event",
      icon: "sparkle",
    });
    // she dodges to another row
    const rows = s.patch.rows
      .map((_row, r) => r)
      .filter((r) => r !== g.row && patch.primeStock(s, r) > 0);
    const nr = rows[(g.shoo * 7 + g.ate) % rows.length];
    if (nr !== undefined) {
      g.row = nr;
      g.x = r3(clamp(g.x + (g.shoo % 2 ? C.goat.hop : -C.goat.hop), -8, 5));
      g.z = aisleZ(g.row);
    }
    ctx.emit({ type: "season/goat", state: "dodge", x: g.x, z: g.z });
    activate(s, { id: "goat", until: s.clock.day, x: g.x, z: g.z, data: null });
  } else if (t.ev === "lost_joey") {
    const a = getActive(s, "lost_joey");
    if (!a) return;
    joeyFound(s, ctx, a);
  } else if (t.ev === "toddler_giant") {
    const a = getActive(s, "toddler_giant");
    const d = a?.data;
    if (!d || d.posing) return;
    d.posing = true;
    t.wait = C.toddler_giant.poseTicks; // stand there and let them pose
  } else if (t.ev === "proposal") {
    const a = getActive(s, "proposal");
    if (!a) return;
    const row = a.data?.row ?? 0;
    s.season.closed[row] = s.clock.minute + C.proposal.ticks;
    s.rep.R = round3(clamp(s.rep.R + C.proposal.dR, 1, 5));
    deactivate(s, "proposal");
    ctx.story("proposal", 30, { row: row + 1 });
    moment(s, 40, fill(L.moments.proposal, { row: row + 1 }));
    ctx.emit({
      type: "toast",
      text: fill(L.proposalGiven, { row: row + 1 }),
      cls: "good",
      icon: "sparkle",
    });
    ctx.emit({ type: "sound", name: "done" });
  } else if (t.ev === "dez_wanders") {
    s.season.dez.away = false;
    s.season.dez.t = 0;
    deactivate(s, "dez_wanders");
    ctx.emit({ type: "toast", text: L.dezBack, cls: "good", icon: "stand" });
  }
}
export function goatLeaves(s: State, ctx: Ctx) {
  const g = s.season.goat;
  if (!g) return;
  ctx.emit({
    type: "toast",
    text: fill(L.goatGone, { n: g.ate }),
    cls: "event",
    icon: "sparkle",
  });
  ctx.emit({ type: "season/goat", state: "gone", x: g.x, z: g.z });
  s.season.totals.goatAte += g.ate;
  if (s.season.totals.goatAte >= 10 && !s.season.goatLogged) {
    s.season.goatLogged = true;
    ctx.story("goat", 60, { N: s.season.totals.goatAte });
  }
  if (g.ate >= 4) moment(s, 14, fill(L.moments.goat, { n: g.ate }));
  s.season.goat = null;
  deactivate(s, "goat");
}
// A hideout id as the toast says it: 'hayfort' -> 'hay fort', 'barnDoor' -> 'barn door'.
export const spotName = (id: string) =>
  own({ hayfort: "hay fort", sail: "shade sail" }, id) ||
  id.replace(/([A-Z])/g, " $1").toLowerCase();
function joeyFound(s: State, ctx: Ctx, a: EventsActive) {
  const C = CAT.lost_joey,
    f = famById(s, a.data?.fam);
  if (f) {
    mod(f, "joey", C.family);
    f.joey = false;
  }
  for (const x of s.season.families)
    if (x !== f && !LEAVING.has(x.state)) mod(x, "joey", C.everyone);
  s.rep.buzz = round3(clamp((s.rep.buzz || 0) + C.buzz, S.buzz[0], S.buzz[1]));
  const spot = spotName(a.data?.spot || "hayfort");
  ctx.emit({
    type: "toast",
    text: fill(L.joeyFound, { spot }),
    cls: "good",
    icon: "sparkle",
  });
  ctx.emit({
    type: "season/joey",
    state: "found",
    x: a.x ?? 0,
    z: a.z ?? 0,
    ...(a.data?.spot !== undefined && { spot: a.data.spot }),
  });
  ctx.emit({ type: "sound", name: "done" });
  ctx.story("joey", 35, { R: nearestRow(a.z ?? 0) + 1, spot });
  moment(s, 35, fill(L.moments.joey, { spot }));
  deactivate(s, "joey_pin");
  deactivate(s, "lost_joey");
  ctx.goalDone("pins");
  if (f) viralRoll(s, ctx, f, true);
}
const nearestRow = (z: number) => clamp(Math.round((z + 1) / 2), 0, 6);

// viral (chain): a 5-star Photo Family at golden hour, with a displayed shiny, or a joey reunion. 30% (fox x2, golden x1.5).
export function viralRoll(s: State, ctx: Ctx, f: Family, joey = false) {
  const C = CAT.viral,
    wi = weekendIndex(s.clock.day);
  if (s.season.viralW === wi) return;
  const cause =
    joey || f.golden || s.patch.shinies.some((x) => x.state === "display");
  if (!cause || (f.type !== "photo" && !joey)) return;
  const p =
    C.chance *
    (f.species === "fox" ? (SP.fox.viral ?? 1) : 1) *
    (f.golden ? CAT.golden_hour.viralMul : 1);
  if (next(ctx.rng("events")) < p) fireNow(s, ctx, "viral");
}
export function goldenFor(f: Family) {
  if (f.golden) return;
  f.golden = true;
  mod(
    f,
    "golden",
    f.type === "photo" ? CAT.golden_hour.photoSat : CAT.golden_hour.sat,
  );
}
// a green puff: families inside the radius drop what they're doing and pick a row outside it
export const startle = (s: State, ctx: Ctx, x: number, z: number) =>
  fireNow(s, ctx, "skunk_startle", { x, z });
