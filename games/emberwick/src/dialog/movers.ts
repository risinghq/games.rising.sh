import { dampA, dampf } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import type { CoreMover } from "../core/terrain/movement.js";
import { moveChar } from "../core/terrain/movement.js";
import type { ActorEntity } from "../chars/types.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../registry/placement.js";
import { trailPush } from "../registry/trail.js";
import type { RulesDialogueActor, RulesMover } from "./types.js";
import { SCENE } from "../registry/cutscene.js";

const MOVER_DEFAULT_SPEED = 1.6;
const MOVER_TIMEOUT_FACTOR = 1.8;
const MOVER_TIMEOUT_BASE_SECONDS = 1.5;
const MOVER_ARRIVAL_DISTANCE = 0.12;
const MOVER_SETTLE_SPEED_RATE = 10;
const MOVER_SETTLE_FACE_RATE = 6;
const MOVER_SPEED_RATE = 8;
const MOVER_TURN_RATE = 8;
const MOVER_NPC_GROUND_PROBE = 0.4;
const MOVER_SNAP_GROUND_PROBE = 1;

// Walks a character to a point on game time; resolves on arrival, or when the walk times out.
export function walkTo(
  c: RulesDialogueActor & CoreMover,
  x: number,
  z: number,
  o: { speed?: number; face?: number } = {},
): Promise<void> {
  return new Promise<void>((resolve) => {
    SCENE.movers = SCENE.movers.filter((mover) => mover.c !== c);
    const speed = o.speed ?? MOVER_DEFAULT_SPEED;
    const timeLimit =
      (Math.hypot(x - c.x, z - c.z) / speed) * MOVER_TIMEOUT_FACTOR +
      MOVER_TIMEOUT_BASE_SECONDS;
    const mover: RulesMover = {
      c,
      x,
      z,
      sp: speed,
      face: o.face,
      t: 0,
      lim: timeLimit,
      done: () => {
        if (!mover.fin) {
          mover.fin = true;
          resolve();
        }
      },
    };
    SCENE.movers.push(mover);
  });
}

// A walk that ran out of time puts the character on the goal instead.
function snapMoverToGoal(m: RulesMover): void {
  const c = m.c;
  c.x = m.x;
  c.z = m.z;
  c.y = groundAt(c.x, c.z, c.y + MOVER_SNAP_GROUND_PROBE).h;
  c.smoothY = c.y;
}

function settleMover(m: RulesMover, dt: number): void {
  const c = m.c;
  c.speed = dampf(c.speed, 0, MOVER_SETTLE_SPEED_RATE, dt);
  if (m.face !== undefined)
    c.face = dampA(c.face, m.face, MOVER_SETTLE_FACE_RATE, dt);
}

function stepMoverToward(
  m: RulesMover,
  dx: number,
  dz: number,
  distance: number,
  dt: number,
): void {
  const c = m.c,
    step = Math.min(distance, m.sp * dt);
  if (c === player || PARTY.includes(c as Character))
    moveChar(c, (dx / distance) * step, (dz / distance) * step, dt);
  else {
    c.x += (dx / distance) * step;
    c.z += (dz / distance) * step;
    c.y = groundAt(c.x, c.z, c.y + MOVER_NPC_GROUND_PROBE).h;
  }
  c.speed = dampf(c.speed, m.sp, MOVER_SPEED_RATE, dt);
  c.face = dampA(c.face, Math.atan2(dx, dz), MOVER_TURN_RATE, dt);
  if (c === player) trailPush(player.x, player.y, player.z);
}

export function updateMovers(dt: number): void {
  for (let i = SCENE.movers.length - 1; i >= 0; i--) {
    const m = SCENE.movers[i]!,
      dx = m.x - m.c.x,
      dz = m.z - m.c.z,
      distance = Math.hypot(dx, dz);
    m.t += dt;
    const timedOut = m.t > m.lim;
    if (timedOut && distance >= MOVER_ARRIVAL_DISTANCE) snapMoverToGoal(m);
    if (distance < MOVER_ARRIVAL_DISTANCE || timedOut) {
      settleMover(m, dt);
      SCENE.movers.splice(i, 1);
      m.done();
      continue;
    }
    stepMoverToward(m, dx, dz, distance, dt);
  }
}

export function isMoving(c: ActorEntity): boolean {
  return SCENE.movers.some((m) => m.c === c);
}
