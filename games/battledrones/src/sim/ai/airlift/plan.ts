import type { Command, Faction, World } from "../../types";
import type { AiState } from "../commander";
import type { AirliftContext } from "./context";
import { garrisonOrders, readIslands } from "./islands";
import { airliftCondors, flyLifts } from "./lifts";
import { intercepts } from "./intercepts";
import { memoOf } from "./memo";
import { gatherRecruits } from "./recruits";
import { airliftActive } from "./queries";
import { homeSpot } from "./spots";
import { strikes } from "./strikes";
import { createTargets } from "./targets";
import { knownEnemies } from "./threats";
import { recordWants } from "./wants";

/** One decision pass: garrisons, lifts, intercepts. */
export function planAirlift(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: AirliftContext,
): Command[] {
  if (!airliftActive(w, faction, s)) return [];
  const m = memoOf(s);
  const islands = readIslands(w, faction, m, ctx);
  const cmds = garrisonOrders(w, faction, islands, ctx);
  const enemies = knownEnemies(w, m, ctx);
  const targets = createTargets(w, faction, s, m, ctx, islands, enemies);
  const home = homeSpot(w, faction, ctx.hqC);
  const recruits = gatherRecruits(w, faction, s, ctx, islands, home, targets);
  const condors = airliftCondors(ctx);
  flyLifts(
    { w, faction, s, m, ctx, home, islands, targets, recruits, cmds },
    condors,
  );
  recordWants(s, m, ctx, islands, targets, recruits, condors);
  cmds.push(...intercepts(w, faction, ctx, islands));
  cmds.push(...strikes(w, faction, s, m, ctx, islands, enemies));
  return cmds;
}
