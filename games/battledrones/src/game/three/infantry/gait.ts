import { lerp } from "../../../core/ease";
import type { Spec } from "./spec";
import type { Bot } from "./types";

export interface Legs {
  hipsY: number;
  thL: number;
  shL: number;
  thR: number;
  shR: number;
}

/**
 * Two-bone leg IK in the leg's plane: thigh and shin angles (about x; the
 * thigh + swings the foot forward, the shin − folds back at the knee) that
 * put the ankle `f` ahead of the hip and `d` below it. (The Goliath walks on
 * it too: three/goliath.ts.)
 */
export function ik(
  f: number,
  d: number,
  a: number,
  b: number,
): [number, number] {
  const r = Math.max(
    Math.abs(a - b) + 1e-4,
    Math.min(a + b - 1e-4, Math.hypot(f, d)),
  );
  const hip = Math.acos(
    Math.max(-1, Math.min(1, (a * a + r * r - b * b) / (2 * a * r))),
  );
  const knee = Math.acos(
    Math.max(-1, Math.min(1, (a * a + b * b - r * r) / (2 * a * b))),
  );
  return [Math.atan2(f, d) + hip, knee - Math.PI];
}

/**
 * A run cycle, braced when firing still. Each foot is planted for `stance` of
 * the stride, sliding back under the hips at just the body's speed (so it
 * stays put on the ground), then lifts and swings forward to land again; the
 * hips ride low enough for the legs to reach (lowest at each footfall), and
 * two-bone IK turns the feet's paths into thigh and knee angles.
 * `move` is 0 standing, 1 at a full run.
 */
export function gait(s: Spec, bot: Bot, move: number, time: number): Legs {
  const phase = bot.phase;
  const stride = (s.cycle * s.stance) / bot.rate;
  const ankle = s.hipY - s.thigh - s.shin;
  const reach = (s.thigh + s.shin) * 0.97;
  const runHip =
    ankle +
    Math.sqrt(Math.max(0, reach * reach - stride * stride * 0.25)) -
    s.crouch;
  const u0 = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  const q = (u0 - s.stance / 2) * Math.PI * 2;
  let hipsY = lerp(s.hipY, runHip - 0.005 * Math.cos(2 * q), move);
  const leg = (u: number): [number, number] => {
    let f: number;
    let lift = 0;
    if (u < s.stance) f = stride * (0.5 - u / s.stance);
    else {
      const k = (u - s.stance) / (1 - s.stance);
      f = stride * (k * k * (3 - 2 * k) - 0.5);
      lift = s.lift * Math.sin(Math.PI * k);
    }
    return ik(f * move, hipsY - ankle - lift * move, s.thigh, s.shin);
  };
  let [thL, shL] = leg(u0);
  let [thR, shR] = leg((u0 + 0.5) % 1);
  const brace = bot.aim * (1 - move);
  if (brace > 0) {
    const br = s.brace;
    thL = lerp(thL, br[0], brace);
    shL = lerp(shL, br[1], brace);
    thR = lerp(thR, br[2], brace);
    shR = lerp(shR, br[3], brace);
    hipsY = lerp(hipsY, s.hipY - br[4], brace);
  }
  const idle = (1 - move) * (1 - bot.aim);
  hipsY += idle * 0.0025 * Math.sin(time / 700 + bot.seed * 7);
  return { hipsY, thL, shL, thR, shR };
}
