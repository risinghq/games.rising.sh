import { UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import { uplinkPay } from "../../objectives";
import { otherSide } from "../../sides";
import type { Faction, Unit, World } from "../../types";
import { dist, sideFrame } from "../../world";
import type { AiState } from "../commander";
import { airspace, route } from "../condor";
import type { Sighting } from "../intel";
import type { AirliftContext } from "./context";
import { footRegion, valueOf, type Island } from "./islands";
import type { AirliftMemo, Point } from "./memo";
import { landingSpot } from "./spots";
import { AIRLIFT } from "./tuning";

/** Squads a Condor carries at most. */
export const CONDOR_SEATS = UNITS.condor.capacity ?? 2;
/** What one squad is worth, to size how many a relay still needs. */
export const SQUAD_VALUE = 110;

export interface LiftTrip {
  it: Island;
  drop: Point;
  waypoint: Point | null;
}

/** What each relay still needs, and the best relay for a Condor. */
export interface Targets {
  crewOf(l: Island["l"]): number;
  /** Value still wanted on a relay's island (0: enough there or on the way), for a lift other than `skip`. */
  deficit(it: Island, skip: number | null): number;
  /**
   * The best relay for Condor `c` with squads worth `cargo` (aboard, or about
   * to board): where it lands, and how it gets there clear of anti-air (the
   * target island's own squads aside: those are what the cargo is weighed
   * against). Null when nothing is worth the trip.
   */
  pick(c: Unit, cargo: number, skip: number | null): LiftTrip | null;
  /** Squad value headed for relay `id` aboard (or boarding) Condors other than `skip`. */
  inbound(id: number, skip: number | null): number;
}

export function createTargets(
  w: World,
  faction: Faction,
  s: AiState,
  m: AirliftMemo,
  ctx: AirliftContext,
  islands: readonly Island[],
  enemies: readonly Sighting[],
): Targets {
  const enemy = otherSide(faction); // (island maps are duels)
  const fr = sideFrame(w, faction);
  const hq = ctx.hqC;
  const enemyHq = { x: w.width - hq.x, y: w.height - hq.y };

  const crewOf = (l: Island["l"]) =>
    s.difficulty !== "easy" && uplinkPay(l) >= AIRLIFT.richPay
      ? AIRLIFT.richCrew
      : 1;

  const inbound = (id: number, skip: number | null): number => {
    let v = 0;
    for (const [cid, lift] of m.lifts) {
      if (
        cid === skip ||
        lift.target !== id ||
        (lift.phase !== "boarding" && lift.phase !== "outbound")
      )
        continue;
      const c = w.units.get(cid);
      if (!c) continue;
      v += valueOf(c.passengers ?? []);
      if (lift.phase === "boarding")
        for (const sid of lift.squads) {
          const u = w.units.get(sid);
          if (u) v += UNITS[u.kind].cost;
        }
    }
    return v;
  };

  const deficit = (it: Island, skip: number | null): number => {
    const l = it.l;
    if (s.difficulty === "easy" && (l.owner === enemy || it.guard > 0))
      return 0; // Easy: neutral and our own only
    const ours = valueOf(it.ours) + inbound(l.id, skip);
    const want =
      it.guard > 0
        ? Math.max(it.guard * AIRLIFT.edge, crewOf(l) * 100)
        : crewOf(l) * 100;
    // ours, crewed and quiet: nothing to do
    if (l.owner === faction && it.ours.length >= crewOf(l) && it.guard === 0)
      return 0;
    return Math.max(0, want - ours);
  };

  /** How much a trip to this island is worth: pay over trip time, shaded by exposure and what is there. */
  const appeal = (it: Island, flight: number, cargo: number): number => {
    const l = it.l;
    const theirs = l.owner === enemy ? 1.6 : 1; // their income lost as well as ours gained
    // nearer them than us: they'll fight for it (a personality's caution)
    const exposure = Math.max(
      -1,
      Math.min(
        1,
        (dist(l.x, l.y, hq.x, hq.y) - dist(l.x, l.y, enemyHq.x, enemyHq.y)) /
          20,
      ),
    );
    const caution = AIRLIFT.caution[s.strategy.name] ?? 0.5;
    let score =
      (uplinkPay(l) * theirs * 60) / (flight / UNITS.condor.speed + 20);
    score *= 1 - 0.35 * caution * exposure;
    // a lone squad racing them to a relay as near them as us (the centre at the start) is a
    // coin toss: one that is ours for the taking first, the race with a full load
    if (
      l.owner === null &&
      it.ours.length === 0 &&
      cargo < 200 &&
      exposure > -0.3
    )
      score *= 0.4;
    score -= it.guard / 100; // a fight first
    if (l.owner === faction && !l.crewed) score *= 1.3; // ours, standing empty: cheap to put right
    return score;
  };

  const pick = (
    c: Unit,
    cargo: number,
    skip: number | null,
  ): LiftTrip | null => {
    let best: (LiftTrip & { score: number; key: Point }) | null = null;
    for (const it of islands) {
      if (deficit(it, skip) <= 0) continue;
      const have = valueOf(it.ours) + inbound(it.l.id, skip);
      // land on a garrison (or under their drones) only able to beat it (with whoever is there already)
      if (it.guard > 0 && have + cargo < it.guard * AIRLIFT.edge) continue;
      const at = landingSpot(w, faction, it, hq);
      if (!at) continue;
      const others = enemies.filter(
        (e) => !(isInfantry(e.kind) && footRegion(w, e) === it.region),
      );
      const { clear } = airspace(w, faction, others);
      const waypoint = route(w, c, at, clear);
      if (waypoint === undefined) continue;
      const flight = dist(c.x, c.y, at.x, at.y) + (waypoint ? 4 : 0);
      const score = appeal(it, flight, cargo);
      const key = fr.toFrame(it.l);
      const better =
        !best ||
        score > best.score + 1e-9 ||
        (Math.abs(score - best.score) <= 1e-9 &&
          (key.y < best.key.y || (key.y === best.key.y && key.x < best.key.x)));
      if (better) best = { it, drop: at, waypoint, score, key };
    }
    return best
      ? { it: best.it, drop: best.drop, waypoint: best.waypoint }
      : null;
  };

  return { crewOf, deficit, pick, inbound };
}
