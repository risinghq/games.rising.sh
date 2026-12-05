// Training squads at a Goliath.
import { goliathsOf, isAnchored } from "../../goliath";
import { isInfantry } from "../../infantry";
import {
  type Faction,
  type QueueItem,
  type UnitKind,
  type World,
} from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import { byId } from "./measures";
import { memos } from "./memory";
import { GOLIATH_AI } from "./tuning";

/**
 * Anchored Goliaths that want a squad trained now, with what (runBays):
 * squads to stand by it (GOLIATH_AI.garrison; more at an island relay, more
 * still with the HQ gone), Rocket Squads once enemy air or armour is about.
 */
export function goliathBarracks(
  w: World,
  faction: Faction,
  s: AiState,
  r: () => number,
  hasHq: boolean,
): { id: number; queue: QueueItem[]; kind: UnitKind }[] {
  const m = memos.get(s);
  const out: { id: number; queue: QueueItem[]; kind: UnitKind }[] = [];
  for (const g of goliathsOf(w, faction).sort(byId)) {
    if (!isAnchored(g) || g.goliath!.queue.length > 0) continue;
    const plan = m?.plans.get(g.id);
    const want = !hasHq
      ? GOLIATH_AI.lastGarrison
      : plan?.site?.kind === "relay"
        ? GOLIATH_AI.relayGarrison
        : GOLIATH_AI.garrison;
    let have = 0;
    for (const u of w.units.values())
      if (
        u.faction === faction &&
        isInfantry(u.kind) &&
        dist(u.x, u.y, g.x, g.y) <= 7
      )
        have++;
    if (have >= want) continue;
    const rockets = s.seenAir >= 2 || s.seenHeavy >= 2;
    out.push({
      id: g.id,
      queue: g.goliath!.queue,
      kind: rockets && r() < 0.6 ? "rocket-squad" : "trooper",
    });
  }
  return out;
}
