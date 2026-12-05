import type { Command, Faction, World } from "../../types";
import { mirror } from "./common";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Sends each idle scout on the next leg of its sweep. */
export function planScouts(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
): Command[] {
  const { mine, hqC } = sit;
  const cmds: Command[] = [];
  for (const scout of mine.filter((u) => u.kind === "scout"))
    if (scout.order.type === "idle") {
      const leg = scoutSweep(w, hqC, s.scoutLeg++);
      cmds.push({
        type: "move",
        faction,
        unitIds: [scout.id],
        x: leg.x,
        y: leg.y,
      });
    }
  return cmds;
}

/** Corner-sweep waypoints for scouts, biased toward the far half. */
function scoutSweep(
  w: World,
  c: { x: number; y: number },
  leg: number,
): { x: number; y: number } {
  const far = mirror(w, c.x, c.y);
  const stops = [
    far,
    { x: far.x, y: c.y },
    { x: c.x, y: far.y },
    { x: w.width / 2, y: w.height / 2 },
  ];
  return stops[leg % stops.length]!;
}
