import { TICK_RATE } from "../../balance";
import type { Unit, World } from "../../types";
import { AIRLIFT } from "../airlift";
import { OPENING_GRACE, RETREAT_ARMY_VALUE } from "./common";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Moves the commander between building up, harassing and the all-in assault. */
export function updateMode(
  w: World,
  s: AiState,
  sit: Situation,
): { raiders: Unit[]; assaultAt: number } {
  const { mine, diff, airlifts, armyValue } = sit;
  // the longer the match drags on (from 7:00, 6% a minute, down to half), the lower the bar for an all-in push
  const minutes = w.tick / TICK_RATE / 60;
  const lateGame = Math.max(0.5, 1 - Math.max(0, minutes - 7) * 0.06);
  // (island relays: a wave walks the long way round by the bridges, and an early one bleeds the
  // squads and air the islands need — no all-in below AIRLIFT.assaultFloor there)
  const assaultValue = airlifts
    ? Math.max(s.strategy.assaultValue, AIRLIFT.assaultFloor)
    : s.strategy.assaultValue;
  const assaultAt = assaultValue * diff.assaultMult * lateGame;
  const raiders = mine.filter(
    (u) =>
      (u.kind === "wasp" || (s.strategy.groundRaids && u.kind === "stinger")) &&
      u.order.type === "idle",
  );
  if (
    s.mode === "buildup" &&
    diff.harass &&
    raiders.length >= s.strategy.harassGroup &&
    s.seenAA <= raiders.length / 2 &&
    w.tick >= OPENING_GRACE
  )
    s.mode = "harass";
  if (armyValue >= assaultAt && s.mode !== "assault") {
    s.mode = "assault";
    s.waveValue = armyValue;
  }
  if (
    s.mode === "assault" &&
    armyValue < Math.max(RETREAT_ARMY_VALUE, s.waveValue * 0.25)
  )
    s.mode = "buildup";
  // Last Stand: there is no enemy base to raid or assault — defend
  if (w.survival) s.mode = "buildup";
  return { raiders, assaultAt };
}
