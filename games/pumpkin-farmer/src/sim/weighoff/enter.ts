// What entering each step does: lines, the step's own data, the sim state it changes.
import { T } from "../tuning.js";
import { WEIGHOFF } from "../calendar.js";
import { next } from "../rng.js";
import { round3, own } from "../util.js";
import { LINES, line } from "../story.js";
import { has } from "../economy.js";
import { fireNow, isActive } from "../events.js";
import * as giant from "../giant.js";
import type { State, Ctx } from "../types.js";
import type { WatchPair, WeighoffStepOf } from "../state.js";
import { L, LF, NW, PZ, WO, gagLine, hrng } from "./ctx.js";
import { chartWords, entryOf, places, plantOfEntry } from "./lookups.js";
import { scorePretty } from "./pretty.js";
import { mainPlant, say } from "./speech.js";

// 8 pairs of eyes, one at a time, around her corner; the UI plays the 15 s and reports which it flashed
export function enterWatch(s: State, st: WeighoffStepOf<"watch">) {
  const r = hrng(s, "watch"),
    y = s.clock.year,
    vis = y >= 4 ? NW.visibleY4 : NW.visible,
    W = WO.nightWatchLayout;
  const spots = W.spots.slice();
  const flood = has(s, "floodlights"),
    mavis = s.hires?.mavis === y,
    nap = mavis && next(r) < NW.mavisNap;
  const pairs: WatchPair[] = [];
  for (let k = 0; k < NW.pairs; k++) {
    const sp =
      spots.splice(Math.floor(next(r) * spots.length), 1)[0] ??
      W.spots[k % W.spots.length];
    const at = round3(W.first + k * W.gap + (next(r) - 0.5) * W.jitter);
    let auto: WatchPair["auto"] = null;
    if (k === 0) auto = "biscuit";
    else if (flood && k % NW.floodlights === 1) auto = "flood";
    else if (mavis && !nap && next(r) < NW.mavis) auto = "mavis";
    if (sp)
      pairs.push({
        k,
        at,
        vis,
        x: sp[0],
        y: sp[1],
        z: sp[2],
        where: sp[3],
        auto,
      });
  }
  st.pairs = pairs;
  st.seconds = NW.seconds;
  st.flood = flood;
  st.mavis = mavis;
  st.nap = nap;
}

export function enterDawn(s: State, ctx: Ctx) {
  s.clock.day = WEIGHOFF;
  s.clock.minute = WO.dawnMinute;
  s.clock.dayFrac = 0;
  // her giants were trucked to the scale at first light: the giant corner is empty, the weigh-off draws her now
  for (const p of giant.enterable(s)) p.stage = "weighed";
  const msgs: string[] = [],
    main = mainPlant(s),
    R = s.weighoff.rivals;
  if (s.clock.year === 1 && main)
    msgs.push(line(s, L.footprints, { name: main.name || "her" }));
  if (!R.mavis.show) msgs.push(L.noShow);
  if (R.lindqvist.show) msgs.push(L.lindqvist);
  if (!giant.enterable(s).length) msgs.push(L.noEntry);
  for (const t of msgs)
    ctx.emit({ type: "toast", text: t, cls: "event", icon: "scale" });
}

export function enterLift(s: State, ctx: Ctx, st: WeighoffStepOf<"lift">) {
  const e = entryOf(s, st.id),
    y = s.clock.year,
    R = s.weighoff.rivals;
  st.auto = has(s, "ring")
    ? "ring"
    : s.owned.forklift?.y === y && y >= LF.forkliftFrom
      ? "forklift"
      : null;
  st.beats = LF.beats + (R.mavis.show && !st.auto ? 1 : 0);
  st.mavisAt = st.beats > LF.beats ? WO.lift2.mavisBeat : -1;
  st.ring = round3(
    Math.max(WO.lift2.minRing, LF.ring - (LF.ringPer500 * (e?.est || 0)) / 500),
  );
  st.neighbours = neighbours(s);
  if (st.auto) say(ctx, "mayor", L.lift[st.auto]);
  else {
    say(ctx, "mayor", L.lift.call);
    if (R.vance.show) say(ctx, "vance", LINES.vance.heckle);
  }
}

export function enterInspect(
  s: State,
  ctx: Ctx,
  st: WeighoffStepOf<"inspect">,
) {
  const p = giant.plantOf(s, st.plot),
    e = entryOf(s, st.id);
  if (!p || !e) return;
  const ex = giant.hiddenCavity(p) || !!p.liftCavity;
  e.exhibition = ex;
  st.pass = !ex;
  // his eyebrow reads the field, not the scale: her published estimate's rank among everybody's
  const ests = s.weighoff.entries
    .filter((x) => !x.gag)
    .map((x) => x.sortEst || 0)
    .sort((a, b) => b - a);
  const rank = ests.indexOf(e.sortEst) + 1;
  st.brow = ex
    ? "none"
    : rank <= WO.brow.up
      ? "up"
      : rank <= WO.brow.slight
        ? "slight"
        : "none";
  // his remark is shown by the UI at the stamp, never before it (the flashlight has to finish its circle)
  st.lines = ex
    ? [LINES.weighmaster.exhibition]
    : [L.pass, LINES.giant.brow[st.brow]];
  if (ex)
    ctx.story("exhibition", LINES.crier.heartbreak.score, {
      NAME: e.name.toUpperCase(),
      FARM: s.meta.farmName.toUpperCase(),
    });
  ctx.emit({
    type: "weighoff/inspected",
    plot: st.plot,
    pass: !ex,
    brow: st.brow,
  });
}

export function enterPretty(s: State, ctx: Ctx, st: WeighoffStepOf<"pretty">) {
  scorePretty(s);
  const pr = s.weighoff.pretty;
  if (!pr) return;
  st.judges = pr.judges;
  say(ctx, "mayor", L.pretty.open);
  const guest = pr.judges.find(
    (j): j is "moss" | "vance" => j === "moss" || j === "vance",
  );
  if (guest) say(ctx, "mayor", L.pretty.guest[guest]);
  // the bees may pick this moment to land on the Weighmaster's hat (design §10 swarm, 15%)
  if (
    s.weighoff.rolls.swarm < T.events.cat.swarm.weighoff &&
    (s.patch?.hives ?? 0) >= T.events.cat.swarm.hives &&
    !isActive(s, "swarm")
  ) {
    fireNow(s, ctx, "swarm", { spot: "weighmasterHat" });
  }
}

export function enterWeigh(s: State, ctx: Ctx, st: WeighoffStepOf<"weigh">) {
  const e = entryOf(s, st.id),
    wo = s.weighoff;
  if (!e) return;
  const p = plantOfEntry(s, e);
  if (e.you) {
    if (p) {
      const E = giant.chartEstimate(s, p),
        W = giant.trueWeight(s, p);
      e.W = W;
      e.chart = E;
      e.pct = round3(W / E - 1);
      st.read = line(s, L.read, { name: e.name, chart: chartWords(E) });
    }
  } else {
    const r = own(wo.rivals, e.id);
    if (r) {
      e.W = r.W;
      e.chart = r.chart;
    }
    if (e.gag) st.note = gagLine(s.clock.year).note;
    else if (e.id === "raccoons") st.note = L.gag.legit;
    if (e.id === "raccoons") fireNow(s, ctx, "raccoon_entry");
    if (e.dq && !e.gag) st.note = e.id === "tom" ? L.dq.tom : L.dq.any;
  }
  e.weighed = true;
  if (e.id === "hoot") say(ctx, "mayor", L.hoot);
  st.standings = places(s);
  st.dq = !!(e.dq || e.exhibition);
  // your reveal's banners and the Weighmaster's verdict: the UI shows them at the lock, never before
  if (e.you && !e.exhibition) {
    const pl = st.standings.find((x) => x.id === e.id)?.place,
      W = e.W ?? 0,
      pct = e.pct ?? 0;
    st.pb = s.clock.year >= PZ.personalBestFrom && W > (wo.best?.W ?? 0);
    st.record = W > wo.record.W;
    st.verdict = st.record
      ? "record"
      : pct >= WO.verdict.heavy
        ? "heavy"
        : pct <= WO.verdict.light
          ? "air"
          : pl === 1
            ? "adequate"
            : "mass";
  }
  ctx.emit({ type: "weighoff/weighed", id: e.id });
}

// one neighbour per 15 four- or five-star families this season, at least 6 (cosmetic)
function neighbours(s: State) {
  const h = s.season?.totals?.starsHist,
    happy = h ? (h[3] ?? 0) + (h[4] ?? 0) : 0; // the season's 4- and 5-star families
  return Math.max(LF.minNeighbours, Math.round(happy / LF.neighbourPer));
}
