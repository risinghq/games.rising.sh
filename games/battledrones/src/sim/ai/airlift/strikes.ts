import { TICK_RATE, UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import { uplinkPay } from "../../objectives";
import { otherSide } from "../../sides";
import type { Command, Faction, Unit, World } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import { AA_COVER, aaSources, aaStrengthAt, type Sighting } from "../intel";
import type { AirliftContext } from "./context";
import { footRegion, type Island } from "./islands";
import type { AirliftMemo } from "./memo";
import { AIRLIFT } from "./tuning";

/**
 * Air strikes on island garrisons: a relay the enemy holds (or whose island
 * their squads stand on, where we have none) gets our idle Wasps and Hornets
 * sent at it, when they outweigh the garrison we know of by
 * AIRLIFT.strikeEdge and no other anti-air we see or remember covers it. The
 * best-paying relay first; one strike per pass. A cleared island is then an
 * easy lift (planAirlift sees it empty).
 */
export function strikes(
  w: World,
  faction: Faction,
  s: AiState,
  m: AirliftMemo,
  ctx: AirliftContext,
  islands: readonly Island[],
  enemies: readonly Sighting[],
): Command[] {
  if (s.difficulty === "easy") return [];
  const enemy: Faction = otherSide(faction); // (island maps are duels)
  const bombers = ctx.army.filter(
    (u) =>
      (u.kind === "wasp" || u.kind === "hornet") &&
      u.order.type === "idle" &&
      !ctx.used.has(u.id) &&
      u.hp >= UNITS[u.kind].hp * 0.5,
  );
  if (bombers.length === 0) return [];
  const targets = islands
    .filter(
      (it) =>
        (it.l.owner === enemy || it.theirs.length > 0) &&
        it.ours.length === 0 &&
        it.enemy > 0,
    )
    .filter(
      (it) =>
        w.tick - (m.strikes.get(it.l.id) ?? -1e9) >=
        AIRLIFT.strikeEvery * TICK_RATE,
    )
    .sort(
      (a, b) =>
        uplinkPay(b.l) - uplinkPay(a.l) ||
        dist(a.l.x, a.l.y, ctx.hqC.x, ctx.hqC.y) -
          dist(b.l.x, b.l.y, ctx.hqC.x, ctx.hqC.y),
    );
  for (const it of targets) {
    const l = it.l;
    // anti-air there besides the garrison itself (that, the strike outweighs)
    const others = enemies.filter(
      (e) => !(isInfantry(e.kind) && footRegion(w, e) === it.region),
    );
    if (aaStrengthAt(aaSources(w, faction, others), l.x, l.y) >= AA_COVER)
      continue;
    const wing = wingFor(
      bombers,
      l,
      Math.max(AIRLIFT.strikeMin, it.enemy * AIRLIFT.strikeEdge),
    );
    if (!wing) continue;
    for (const u of wing) ctx.used.add(u.id);
    m.strikes.set(l.id, w.tick);
    return [
      {
        type: "attackMove",
        faction,
        unitIds: wing.map((u) => u.id),
        x: l.x,
        y: l.y,
      },
    ];
  }
  return [];
}

/** The bombers nearest the relay that together are worth `need`, or null when all of them are not. */
function wingFor(
  bombers: readonly Unit[],
  at: { x: number; y: number },
  need: number,
): Unit[] | null {
  const wing: Unit[] = [];
  let v = 0;
  for (const u of [...bombers].sort(
    (a, b) => dist(a.x, a.y, at.x, at.y) - dist(b.x, b.y, at.x, at.y),
  )) {
    if (v >= need) break;
    wing.push(u);
    v += UNITS[u.kind].cost;
  }
  return v >= need ? wing : null;
}
