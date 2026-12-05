import { isLoaded } from "../../transport";
import type { Unit } from "../../types";
import type { AiState } from "../commander";
import type { AirliftContext } from "./context";
import type { Island } from "./islands";
import type { AirliftMemo } from "./memo";
import type { Recruits } from "./recruits";
import { CONDOR_SEATS, SQUAD_VALUE, type Targets } from "./targets";
import { AIRLIFT } from "./tuning";

/**
 * What the Assembly Bay and the Airpad should know (the memo's `wantSquads`
 * and `openTargets`), and the squads the next lifts will want, kept waiting at
 * home (not swept off with a wave or to a guard post).
 */
export function recordWants(
  s: AiState,
  m: AirliftMemo,
  ctx: AirliftContext,
  islands: readonly Island[],
  targets: Targets,
  recruits: Recruits,
  condors: readonly Unit[],
): void {
  let want = 0;
  let open = 0;
  for (const it of islands) {
    const d = targets.deficit(it, null);
    if (d <= 0) continue;
    open++;
    want += Math.min(CONDOR_SEATS, Math.ceil(d / SQUAD_VALUE));
  }
  const waiting = recruits.free();
  m.wantSquads = Math.max(0, want + 1 - waiting.length);
  m.openTargets = open;
  // (no more than the airlift's own Condors could carry: Condors bought for a Goliath's lift
  // and back from it don't keep a second wave of squads sitting at home)
  const empty = Math.min(
    AIRLIFT.condors[s.difficulty],
    condors.filter((c) => !isLoaded(c)).length,
  );
  waiting
    .slice(0, Math.min(want, CONDOR_SEATS * empty))
    .forEach((u) => ctx.used.add(u.id));
}
