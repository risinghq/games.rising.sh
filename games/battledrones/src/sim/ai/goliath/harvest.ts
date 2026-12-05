// The harvesters sent to a Goliath's field.
import { TICK_RATE } from "../../balance";
import { distToFootprint, isAnchored } from "../../goliath";
import { type Command, type Faction, type Unit, type World } from "../../types";
import { canGetWithin, dist, nearestDropSite } from "../../world";
import type { AiState } from "../commander";
import { fieldLeft, nearestFieldTile } from "./fields";
import { memos, type P } from "./memory";
import { GOLIATH_AI } from "./tuning";

/**
 * Harvesters for the fields our anchored Goliaths work (call from the
 * economy pass): `extra` more wanted beyond the base's count, `keep` (ids
 * the base must not re-task) and the harvest orders that send them out — or
 * bring them home when their Goliath has moved on and no outpost Depot
 * serves the field.
 */
export function goliathHarvest(
  w: World,
  faction: Faction,
  s: AiState,
  harvesters: Unit[],
  homeField: () => P | null,
): { extra: number; keep: Set<number>; cmds: Command[] } {
  const m = memos.get(s);
  const keep = new Set<number>();
  const cmds: Command[] = [];
  if (!m) return { extra: 0, keep, cmds };
  let extra = 0;
  const claimed = new Set<number>();
  for (const plan of m.plans.values())
    for (const id of plan.harvesters) claimed.add(id);
  for (const [id, plan] of [...m.plans].sort((a, b) => a[0] - b[0])) {
    const g = w.units.get(id);
    const site = plan.site;
    const working =
      !!g &&
      plan.phase === "hold" &&
      isAnchored(g) &&
      !!site?.field &&
      fieldLeft(w, site.field, 5) > 0;
    if (!working) {
      // moved on: back home, unless an outpost Depot by the field takes their scrap
      if (plan.harvesters.length > 0) {
        const field = site?.field;
        const ds = field
          ? nearestDropSite(w, faction, field.x, field.y, "ground")
          : null;
        const served =
          !!field &&
          !!ds &&
          ds.id !== id &&
          distToFootprint(ds.tx, ds.ty, ds.size, field.x, field.y) <=
            GOLIATH_AI.siteServed;
        const back = plan.harvesters
          .map((h) => w.units.get(h))
          .filter((h): h is Unit => !!h);
        const home = !served && back.length > 0 ? homeField() : null;
        if (home)
          cmds.push({
            type: "harvest",
            faction,
            unitIds: back.map((h) => h.id),
            x: home.x,
            y: home.y,
          });
        plan.harvesters = [];
      }
      continue;
    }
    const want = GOLIATH_AI.harvesters[s.strategy.name];
    extra += want;
    plan.harvesters = plan.harvesters.filter((h) => w.units.has(h));
    for (const h of plan.harvesters) keep.add(h);
    if (plan.harvesters.length >= want) continue;
    const target =
      nearestFieldTile(w, faction, g!, 6) ??
      nearestFieldTile(w, faction, site!.field!, 6);
    if (!target) continue;
    // idle ones first, then those mining near home (not in a fight, not unloading), nearest first
    const pool = harvesters
      .filter(
        (h) => !claimed.has(h.id) && w.tick - h.damagedTick > 4 * TICK_RATE,
      )
      .filter(
        (h) =>
          h.order.type === "idle" ||
          (h.order.type === "harvest" && h.order.phase !== "unloading"),
      )
      .filter((h) =>
        canGetWithin(w, "ground", h.x, h.y, target.x, target.y, 1.5),
      )
      .sort(
        (a, b) =>
          (a.order.type === "idle" ? 0 : 1) -
            (b.order.type === "idle" ? 0 : 1) ||
          dist(a.x, a.y, target.x, target.y) -
            dist(b.x, b.y, target.x, target.y) ||
          a.id - b.id,
      );
    // (never the last one at home: the base keeps mining)
    const spare = Math.max(0, harvesters.length - claimed.size - 1);
    const picks = pool.slice(0, Math.min(want - plan.harvesters.length, spare));
    if (picks.length === 0) continue;
    for (const h of picks) {
      plan.harvesters.push(h.id);
      claimed.add(h.id);
      keep.add(h.id);
    }
    cmds.push({
      type: "harvest",
      faction,
      unitIds: picks.map((h) => h.id),
      x: target.x,
      y: target.y,
    });
  }
  return { extra, keep, cmds };
}
