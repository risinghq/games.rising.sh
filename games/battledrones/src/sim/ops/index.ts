/**
 * Ops: a short campaign of handcrafted scenarios on the existing maps, each
 * with a twist objective and a three-star rating. An op is data — a map, an
 * enemy (an AI commander with a fixed personality, the Last Stand wave
 * director, or nobody), rules (per-side bans, a frozen economy, mutators),
 * a setup function that pre-places buildings and units, primary goals and
 * two star conditions.
 *
 * Goals are pure functions of the world, evaluated once per second by
 * tickOps() (called from step() only when World.ops is set). Meeting every
 * primary goal — or destroying the enemy HQ, as ever — wins the op; failing
 * one loses it. Either way tickOps sets World.winner, so the normal end flow
 * (finale, report, career) runs unchanged. Deterministic: no Math.random.
 */

export * from "./campaign";
export * from "./goals";
export * from "./setup";
export * from "./tick";
export * from "./types";
