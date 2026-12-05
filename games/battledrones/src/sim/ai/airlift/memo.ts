import type { AiState } from "../commander";
import type { Sighting } from "../intel";

export type LiftPhase = "home" | "boarding" | "outbound" | "return";
export type Point = { x: number; y: number };

export interface Lift {
  phase: LiftPhase;
  /** The relay it's flying for (Uplink id). */
  target: number | null;
  /** Squads boarding or aboard. */
  squads: number[];
  /** Tick the phase began. */
  since: number;
  launchHp: number;
  drop: Point | null;
  waypoint: Point | null;
  /** Tick it last came home turned back (a loaded Condor waits AIRLIFT.retry before trying again). */
  turnedBack: number;
  /** A boarding not done by this tick goes with whoever is aboard (or is called off). */
  boardBy: number;
}

/** What the airlift remembers between passes, per commander. */
export interface AirliftMemo {
  lifts: Map<number, Lift>;
  /** Relay id → the enemy infantry value we last saw on its island, and when. */
  intel: Map<number, { value: number; tick: number }>;
  /** Anti-air a turned-back lift ran into (where it was seen), until `until`. */
  threats: (Sighting & { until: number })[];
  lastLaunch: number;
  /** Squads the plan could fly out right now (the Assembly Bay reads it). */
  wantSquads: number;
  /** Relays the plan wants more squads on than its Condors are carrying (for a second Condor). */
  openTargets: number;
  /** Relay id → tick of the last air strike sent at it. */
  strikes: Map<number, number>;
}

const memos = new WeakMap<AiState, AirliftMemo>();

/** The commander's memo, if the airlift has run for it. */
export const peekMemo = (s: AiState): AirliftMemo | undefined => memos.get(s);

export function memoOf(s: AiState): AirliftMemo {
  let m = memos.get(s);
  if (!m) {
    m = {
      lifts: new Map(),
      intel: new Map(),
      threats: [],
      lastLaunch: -1e9,
      wantSquads: 0,
      openTargets: 0,
      strikes: new Map(),
    };
    memos.set(s, m);
  }
  return m;
}

export function newLift(startHp: number, tick: number): Lift {
  return {
    phase: "home",
    target: null,
    squads: [],
    since: tick,
    launchHp: startHp,
    drop: null,
    waypoint: null,
    turnedBack: -1e9,
    boardBy: 0,
  };
}
