import { TAU, rnd } from "../../core/shared.js";
import { spawnEnemy } from "../../combat/enemy-core/enemy-lifecycle.js";
import type { StoryEnemy } from "../../world/shared-types-helpers.js";
import { FIELD } from "../../setup/npc-state.js";
import { FINALE } from "../../registry/finale.js";

const RING_ENEMY_COUNT = 24;
const RING_RADIUS_RANGE = [15, 18.5] as const;
const RING_ANGLE_JITTER = 0.1;
const RING_DRIFT_SPEED_RANGE = [0.03, 0.06] as const;
// Every sixth enemy in the ring is a shade; the rest are gloamlings.
const RING_SHADE_EVERY = 6;

// The Wood's gloam stands round the Long Field, drifting slowly round the centre in
// alternating directions.
export function spawnRing(n = RING_ENEMY_COUNT): void {
  const field = FIELD();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-RING_ANGLE_JITTER, RING_ANGLE_JITTER),
      r = rnd(...RING_RADIUS_RANGE),
      x = field.x + Math.cos(a) * r,
      z = field.z + Math.sin(a) * r;
    const kind = i % RING_SHADE_EVERY === 0 ? "shade" : "gloamling";
    const enemy: StoryEnemy = spawnEnemy(kind, x, z, { zone: "ring" });
    enemy.ring = {
      cx: field.x,
      cz: field.z,
      r,
      a,
      sp: rnd(...RING_DRIFT_SPEED_RANGE) * (i % 2 ? 1 : -1),
    };
    enemy.fade = 0;
    FINALE.ring.push(enemy);
  }
}
