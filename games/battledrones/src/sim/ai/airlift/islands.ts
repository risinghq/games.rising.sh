import { OBJECTIVES, TICK_RATE, UNITS } from "../../balance";
import { isVisible } from "../../fog";
import { isInfantry } from "../../infantry";
import { cos, sin } from "../../fmath";
import { otherSide } from "../../sides";
import type { Command, Faction, Unit, Uplink, World } from "../../types";
import { dist, regionAt, sideFrame } from "../../world";
import type { AirliftContext } from "./context";
import type { AirliftMemo, Point } from "./memo";
import { AIRLIFT } from "./tuning";

export interface Island {
  l: Uplink;
  region: number;
  /** Our squads on the island. */
  ours: Unit[];
  /** Enemy squads we see on it. */
  theirs: Unit[];
  /** Enemy infantry value we reckon is there (seen now, remembered, or guessed). */
  enemy: number;
  /** Enemy Wasps and Hornets we see over it… */
  air: Unit[];
  /** …and all a landing there has to beat: their squads and those drones. */
  guard: number;
}

/** Relays only robot infantry can take (island Uplinks). */
export const islandRelays = (w: World): Uplink[] =>
  w.objectives.uplinks.filter((l) => l.infantryOnly);

export const footRegion = (w: World, p: Point): number =>
  regionAt(w, Math.floor(p.x), Math.floor(p.y), "foot");
export const valueOf = (us: readonly { kind: Unit["kind"] }[]) =>
  us.reduce((v, u) => v + UNITS[u.kind].cost, 0);

/** Who is on each island: our squads, and what we see or saw of theirs. Updates what the memo remembers. */
export function readIslands(
  w: World,
  faction: Faction,
  m: AirliftMemo,
  ctx: AirliftContext,
): Island[] {
  const enemy = otherSide(faction); // (island maps are duels)
  return islandRelays(w).map((l) => {
    const region = footRegion(w, l);
    const ours = ctx.mine.filter(
      (u) => isInfantry(u.kind) && footRegion(w, u) === region,
    );
    const theirs = ctx.seen.filter(
      (u) => isInfantry(u.kind) && footRegion(w, u) === region,
    );
    const seenValue = valueOf(theirs);
    // the relay in plain sight (ours, or someone of ours close by): what we see is all there is
    if (
      theirs.length > 0 ||
      isVisible(w, faction, Math.floor(l.x), Math.floor(l.y))
    )
      m.intel.set(l.id, { value: seenValue, tick: w.tick });
    const intel = m.intel.get(l.id);
    const recent = intel && w.tick - intel.tick < AIRLIFT.recall * TICK_RATE;
    const enemyValue =
      theirs.length > 0
        ? seenValue
        : recent
          ? intel!.value
          : l.owner === enemy
            ? AIRLIFT.guess
            : 0;
    // their drones circling it (in sight now) shoot up a landing as surely as a garrison
    const air = ctx.seen.filter(
      (u) =>
        (u.kind === "wasp" || u.kind === "hornet") &&
        dist(u.x, u.y, l.x, l.y) <= AIRLIFT.airGuard,
    );
    return {
      l,
      region,
      ours,
      theirs,
      enemy: enemyValue,
      air,
      guard: enemyValue + valueOf(air),
    };
  });
}

/**
 * Garrisons: our squads on an island hold its relay. They stay out of every
 * other tactic and walk back into the zone after a chase; with an enemy squad
 * in sight they stand at their posts and fight.
 */
export function garrisonOrders(
  w: World,
  faction: Faction,
  islands: readonly Island[],
  ctx: AirliftContext,
): Command[] {
  const cmds: Command[] = [];
  for (const it of islands) {
    for (const u of it.ours) ctx.used.add(u.id);
    const fight = it.theirs.length > 0;
    it.ours.forEach((u, i) => {
      if (u.order.type !== "idle" || u.autoTargetId !== null) return; // busy (moving, or shooting at something)
      const inZone =
        dist(u.x, u.y, it.l.x, it.l.y) <= OBJECTIVES.uplink.radius - 0.6;
      if (inZone && !fight) return;
      const post = postSpot(w, faction, it, i);
      if (dist(u.x, u.y, post.x, post.y) <= 0.6) return;
      cmds.push({
        type: "attackMove",
        faction,
        unitIds: [u.id],
        x: post.x,
        y: post.y,
      });
    });
  }
  return cmds;
}

/**
 * Garrison squad `i`'s post on its relay: the relay itself for the first,
 * a small ring round it for the rest (in the side's own frame, so mirror-image
 * garrisons stand as mirror images), on ground of the island.
 */
function postSpot(w: World, faction: Faction, it: Island, i: number): Point {
  const l = it.l;
  if (i === 0) return { x: l.x, y: l.y };
  const fr = sideFrame(w, faction);
  const c = fr.toFrame(l);
  const a = (i - 1) * ((2 * Math.PI) / 5) + 0.6;
  const p = fr.toWorld({ x: c.x + sin(a) * 1.1, y: c.y - cos(a) * 1.1 });
  return footRegion(w, p) === it.region ? p : { x: l.x, y: l.y };
}
