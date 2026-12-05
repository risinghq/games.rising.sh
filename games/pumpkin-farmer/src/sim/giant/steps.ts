// The season's daily steps: feed, refill, swings, stages.
import { clamp, fill, own } from "../util.js";
import { has, canAfford } from "../economy.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import { D, GL, GT } from "./ctx.js";
import { feedCost, fishIn, target } from "./model.js";
import { movingReceipt, promoteBackup, transplant } from "./moving.js";
import { plants } from "./plants.js";

// ------------------------------------------------------------ the season's steps
export function payFeed(s: State, ctx: Ctx) {
  const g = s.giant;
  if (plants(s).every((p) => p.split === "blowout")) {
    g.fedToday = "none";
    return;
  } // nobody left to feed
  let feed = g.feed;
  if (g.kelpFree > 0)
    feed = feed === "fish" || feed === "both" ? "both" : "kelp";
  // feed switched off for want of cash comes back on by itself once there's a week of it in the tin
  if (
    g.feed === "none" &&
    g.feedWanted &&
    canAfford(s, feedCost(g.feedWanted) * GT.feedResumeDays)
  ) {
    g.feed = g.feedWanted;
    g.feedWanted = null;
    if (g.kelpFree <= 0) feed = g.feed;
    ctx.emit({
      type: "toast",
      text: fill(GL.feedBack, { feed: own(GL.feedName, g.feed) }),
      cls: "good",
    });
  }
  let cost = feedCost(g.feed);
  if (g.kelpFree > 0) cost = fishIn(feed) ? GT.feed.fish.cost : 0;
  if (cost > 0) {
    if (!canAfford(s, cost)) {
      g.feedWanted = g.feed;
      g.feed = "none";
      feed = g.kelpFree > 0 ? "kelp" : "none";
      ctx.emit({ type: "toast", text: GL.feedOff, cls: "warn" });
    } else ctx.money(-cost, "feed");
  }
  g.fedToday = feed;
}
export function refill(s: State, ctx: Ctx, p: GiantPlant) {
  const g = s.giant,
    soaker = has(s, "soaker");
  const before = p.m,
    cap = soaker ? GT.soakerRefill : GT.regime.maxRefill;
  p.m = clamp(
    p.m +
      Math.min(cap, Math.max(0, target(g.regime) - p.m)) +
      (s.weather.rain ? GT.moisture.rain : 0),
    0,
    1,
  );
  if (!soaker || s.weather.rain) checkSwing(s, ctx, p);
  return p.m - before;
}
// A rise of more than 0.25 over the last three days is a swing: stress x3 for three days.
export function checkSwing(_s: State, ctx: Ctx, p: GiantPlant) {
  const low = Math.min(...p.mHist.slice(-GT.swing.days), p.m);
  if (p.m - low > GT.swing.rise && p.swing <= 0) {
    p.swing = GT.swing.days;
    ctx.emit({ type: "giant/swing", plot: p.plot });
    return true;
  }
  return false;
}
export function stageStep(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  const g = s.giant;
  if (p.stage === "started" && p.germDay != null && d >= p.germDay) {
    if (p.failed) promoteBackup(s, ctx, p, d);
    else {
      p.stage = "sprout";
      ctx.emit({ type: "giant/germinated", plot: p.plot });
    }
  }
  const cables = has(s, "cables") ? GT.cablesDays : 0;
  if (
    p.stage === "sprout" &&
    d >=
      Math.max(g.moving?.day ?? D(GT.transplant) - cables, (p.germDay ?? 0) + 3)
  )
    transplant(s, ctx, p, d, cables);
  if (p.stage === "seedling" && p.vineDay != null && d >= p.vineDay)
    p.stage = "vine";
  if (p.stage === "vine" && p.flowerDay != null && d >= p.flowerDay) {
    p.stage = "flower";
    p.cardDay = d + 1;
    const [lo, hi] = GT.vigorHint;
    p.vigorHint =
      p.secret.vigor > hi
        ? "vigorous"
        : p.secret.vigor < lo
          ? "so-so"
          : "steady";
    ctx.emit({ type: "giant/flower", plot: p.plot });
    if (p.plot === 1) movingReceipt(s, ctx);
  }
}
