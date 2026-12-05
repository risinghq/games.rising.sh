// Moving a Goliath's plan between phases, and giving up on a site.
import { TICK_RATE } from "../../balance";
import type { World } from "../../types";
import type { Memo, Phase, Plan, Site } from "./memory";
import { GOLIATH_AI } from "./tuning";

export function setPhase(w: World, plan: Plan, p: Phase): void {
  if (plan.phase !== p) plan.since = w.tick;
  if (plan.phase !== p && (p === "dig" || p === "pack")) plan.outposts = []; // (a new stay, or the end of one)
  plan.phase = p;
  plan.tries = 0;
}

/** Give up on a site for a while (no way there, no room, taken). */
export function avoidSite(w: World, m: Memo, site: Site | null): void {
  if (!site) return;
  const p = site.field ?? site.at;
  m.avoid.push({
    x: p.x,
    y: p.y,
    until: w.tick + GOLIATH_AI.avoid * TICK_RATE,
  });
}
