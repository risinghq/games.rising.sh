import { TICK_RATE, UNITS } from "../../balance";
import type { Unit, World, Faction } from "../../types";
import { dist } from "../../world";
import type { AiState } from "../commander";
import { aaWeight, seenEnemies, type Sighting } from "../intel";
import { CONDOR_AI } from "./tuning";

export type DropPhase =
  | "ready"
  | "boarding"
  | "loaded"
  | "transit"
  | "drop"
  | "return";

export interface CondorMemo {
  phase: DropPhase;
  condorId: number | null;
  /** Squads boarding or aboard. */
  squads: number[];
  /** Tick the current phase began. */
  since: number;
  waypoint: { x: number; y: number } | null;
  drop: { x: number; y: number } | null;
  /** A lift to the front (frontDrop): where the wave is headed, for the squads to follow once down. Null on a raid. */
  goal: { x: number; y: number } | null;
  /** Squads set down on a raid, the tick they rejoin the army, and the harvester line they work. */
  raiders: number[];
  raidUntil: number;
  field: { x: number; y: number } | null;
  /** Tick of the last landing (or called-off drop). */
  lastDrop: number;
  /** HP when the current trip began, and whether it was called off (the squads are then set down at home, and walk). */
  launchHp: number;
  turnedBack: boolean;
  built: number;
  /** Id of the newest Condor the plan has flown (Condors come in id order). */
  lastAdopted: number;
  lostTick: number;
  /** Enemies a called-off drop ran into: where they were seen, remembered until `until` (fog hides them again on the way home). */
  threats: (Sighting & { until: number })[];
}

const memos = new WeakMap<AiState, CondorMemo>();
export function condorMemo(s: AiState): CondorMemo {
  let m = memos.get(s);
  if (!m) {
    m = {
      phase: "ready",
      condorId: null,
      squads: [],
      since: 0,
      waypoint: null,
      drop: null,
      goal: null,
      raiders: [],
      raidUntil: 0,
      field: null,
      lastDrop: -1e9,
      launchHp: 0,
      turnedBack: false,
      built: 0,
      lastAdopted: -1,
      lostTick: -1e9,
      threats: [],
    };
    memos.set(s, m);
  }
  return m;
}

/** Our Condor gone since we last looked (shot down: its squads bailed out, or went down with it)? Start the rebuild clock. */
export function noteLoss(w: World, m: CondorMemo): void {
  if (m.condorId !== null && !w.units.has(m.condorId)) {
    m.lostTick = w.tick;
    m.condorId = null;
  }
}

/** Squads the drop plan has a claim on this pass (boarding, or out raiding): other tactics leave them be. */
export function condorHolds(w: World, s: AiState): number[] {
  const m = memos.get(s);
  if (!m) return [];
  const out: number[] = [];
  if (m.phase === "boarding")
    for (const id of m.squads) if (w.units.has(id)) out.push(id);
  if (w.tick < m.raidUntil)
    for (const id of m.raiders) if (w.units.has(id)) out.push(id);
  return out;
}

/** The Condor the drop plan flies (it is never taken for a Goliath's lift), or null. */
export function dropCondorId(s: AiState): number | null {
  return memos.get(s)?.condorId ?? null;
}

export function setDropPhase(m: CondorMemo, p: DropPhase, tick: number): void {
  if (m.phase !== p) m.since = tick;
  m.phase = p;
}

/**
 * The enemies the drop plan reckons with: those in sight, and those a
 * called-off drop ran into lately (where they were seen; CondorMemo.threats).
 */
export function known(w: World, faction: Faction, m: CondorMemo): Sighting[] {
  const seen: Sighting[] = seenEnemies(w, faction);
  m.threats = m.threats.filter((t) => t.until > w.tick);
  const ids = new Set(seen.map((u) => u.id));
  return [...seen, ...m.threats.filter((t) => !ids.has(t.id))];
}

/**
 * A drop called off: remember the guards and anti-air in sight within
 * CONDOR_AI.recallRadius of the Condor or its landing zone, where they are
 * now, for CONDOR_AI.recall s, so the next drop doesn't fly back into them.
 */
export function noteDropThreats(
  w: World,
  faction: Faction,
  m: CondorMemo,
  c: Unit,
): void {
  const until = w.tick + CONDOR_AI.recall * TICK_RATE;
  const r = CONDOR_AI.recallRadius;
  for (const e of seenEnemies(w, faction)) {
    const st = UNITS[e.kind];
    if (!((st.dps > 0 && st.domain === "ground") || aaWeight(st) > 0)) continue;
    if (
      dist(e.x, e.y, c.x, c.y) > r &&
      (!m.drop || dist(e.x, e.y, m.drop.x, m.drop.y) > r)
    )
      continue;
    m.threats = m.threats.filter((t) => t.id !== e.id);
    m.threats.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, until });
  }
}
