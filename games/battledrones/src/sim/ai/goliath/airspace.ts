// The anti-air a lift reckons with.
import { rulesOf } from "../../rules";
import type { Faction, World } from "../../types";
import { dist } from "../../world";
import { aaSources, aaStrengthAt, type Sighting } from "../intel";
import { GOLIATH_AI } from "./tuning";

/** Anti-air (Flak-weighted) the lift reckons with along a straight leg: clear when nothing above GOLIATH_AI.liftAa covers it. */
export function liftAirspace(
  w: World,
  faction: Faction,
  seen: readonly Sighting[],
) {
  const sources = aaSources(w, faction, seen);
  // (under Robot Love a lift never flies within loveGap of an enemy Goliath: a meeting is a draw)
  const love = rulesOf(w).robotLove
    ? seen.filter((e) => e.kind === "goliath")
    : [];
  const covered = (x: number, y: number) =>
    aaStrengthAt(sources, x, y) > GOLIATH_AI.liftAa ||
    love.some((e) => dist(e.x, e.y, x, y) < GOLIATH_AI.loveGap);
  const clear = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.ceil(dist(ax, ay, bx, by)));
    for (let i = 1; i <= n; i++)
      if (covered(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n))
        return false;
    return true;
  };
  return { covered, clear };
}
