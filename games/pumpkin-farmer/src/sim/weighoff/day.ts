// Building the day: the entries, the steps, and starting the weigh-off.
import { T, rivalOf } from "../tuning.js";
import * as giant from "../giant.js";
import type { State, Ctx } from "../types.js";
import type { WeighoffEntry, WeighoffStep, WeighoffStepOf } from "../state.js";
import { RV, WO, gagLine } from "./ctx.js";
import { heistInterest, rivalField } from "./rivals.js";
import { go } from "./steps.js";

// ------------------------------------------------------------ building the day
const rankKey = (e: WeighoffEntry) =>
  e.id === "raccoons" ? 0 : rivalOf(e.id)?.last ? 2 : 1;

function makeEntries(s: State) {
  const wo = s.weighoff,
    out: WeighoffEntry[] = [];
  for (const p of giant.enterable(s)) {
    const est = giant.publishedEstimate(s, p);
    out.push({
      id: `you${p.plot}`,
      you: true,
      plot: p.plot,
      name: p.name || "Your giant",
      grower: s.meta.surname,
      farm: s.meta.farmName,
      species: s.meta.species,
      est,
      sortEst: est,
      dq: false,
      weighed: false,
      pallet: -1,
    });
  }
  for (const r of rivalField(s)) {
    const R = RV[r.id];
    out.push({
      id: r.id,
      you: false,
      name: r.gag ? gagLine(s.clock.year).name : r.name,
      grower: R.name,
      farm: R.farm,
      species: R.species,
      est: r.est,
      sortEst: r.est ?? r.chart,
      gag: r.gag,
      dq: r.dq,
      weighed: false,
      pallet: -1,
      beauty: r.gag ? 0 : r.id === "raccoons" ? WO.gag.beauty : R.beauty,
    });
  }
  // the weigh-in order: the raccoons first, then ascending published estimates, Prof. Hoot last by lantern
  const order = out
    .slice()
    .sort((a, b) => rankKey(a) - rankKey(b) || a.sortEst - b.sortEst);
  wo.order = order.map((e) => e.id);
  // pallets along the north fence in weigh-in order (yours sit in the line too, until the lift)
  order.forEach((e, k) => {
    e.pallet = k;
  });
  wo.entries = out;
}

const watchStep = (): WeighoffStepOf<"watch"> => ({
  k: "watch",
  pairs: [],
  seconds: 0,
  flood: false,
  mavis: false,
  nap: false,
});
const liftStep = (plot: number, id: string): WeighoffStepOf<"lift"> => ({
  k: "lift",
  plot,
  id,
  auto: null,
  beats: 0,
  mavisAt: -1,
  ring: 0,
  neighbours: 0,
});
const inspectStep = (plot: number, id: string): WeighoffStepOf<"inspect"> => ({
  k: "inspect",
  plot,
  id,
  pass: false,
  brow: "none",
  lines: [],
});
const weighStep = (id: string): WeighoffStepOf<"weigh"> => ({
  k: "weigh",
  id,
  standings: [],
  dq: false,
});
const resultsStep = (): WeighoffStepOf<"results"> => ({
  k: "results",
  place: null,
  prizes: [],
  total: 0,
  pb: false,
  record: false,
  crown: false,
  best: null,
  W: null,
  pct: null,
  prettyPlace: null,
  winner: null,
  vows: null,
  exhibition: false,
});

function buildSteps(s: State): WeighoffStep[] {
  const wo = s.weighoff,
    steps: WeighoffStep[] = [{ k: "eve" }];
  if (wo.heist) steps.push(watchStep());
  steps.push({ k: "dawn" }, { k: "arrive" }, { k: "welcome" });
  for (const e of wo.entries)
    if (e.you && e.plot !== undefined)
      steps.push(liftStep(e.plot, e.id), inspectStep(e.plot, e.id));
  steps.push({ k: "pretty", judges: [] });
  for (const id of wo.order) steps.push(weighStep(id));
  steps.push(resultsStep());
  return steps;
}

export function start(s: State, ctx: Ctx) {
  const wo = s.weighoff;
  wo.year = s.clock.year;
  makeEntries(s);
  wo.heist =
    s.clock.year >= T.events.cat.heist_scouts.fromYear &&
    giant.enterable(s).length > 0 &&
    wo.rolls.heist < heistInterest(s);
  wo.pretty = null;
  wo.results = null;
  wo.steps = buildSteps(s);
  wo.i = -1;
  go(s, ctx, 0);
}
