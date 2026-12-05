import { TICK_RATE, UNITS } from "../../balance";
import type { Unit, World } from "../../types";
import { dist } from "../../world";
import { aaWeight, type Sighting } from "../intel";
import type { AirliftContext } from "./context";
import type { AirliftMemo, Point } from "./memo";
import { AIRLIFT } from "./tuning";

/** A lift turned back: remember the anti-air (and guards) in sight near it or its landing zone. */
export function noteLiftThreats(
  w: World,
  m: AirliftMemo,
  c: Unit,
  drop: Point | null,
  seen: readonly Unit[],
): void {
  const until = w.tick + AIRLIFT.threatRecall * TICK_RATE;
  const r = AIRLIFT.threatRadius;
  for (const e of seen) {
    if (aaWeight(UNITS[e.kind]) <= 0) continue;
    if (
      dist(e.x, e.y, c.x, c.y) > r &&
      (!drop || dist(e.x, e.y, drop.x, drop.y) > r)
    )
      continue;
    m.threats = m.threats.filter((t) => t.id !== e.id);
    m.threats.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, until });
  }
}

/** Remembered anti-air (a turned-back lift's), plus what we see now. Drops the memories that ran out. */
export function knownEnemies(
  w: World,
  m: AirliftMemo,
  ctx: AirliftContext,
): Sighting[] {
  m.threats = m.threats.filter((t) => t.until > w.tick);
  const seenIds = new Set(ctx.seen.map((u) => u.id));
  return [...ctx.seen, ...m.threats.filter((t) => !seenIds.has(t.id))];
}
