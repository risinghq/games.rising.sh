/**
 * Robot infantry: small articulated biped robots in the vehicles' painted
 * style (gunmetal limbs, chunky team-colour shoulder pads and back plates
 * that read from the tilted top-down camera, amber visors and lights).
 *
 * A squad is ONE sim unit drawn as several robots in a loose formation that
 * turns with the unit. All of a squad's robots are one skinned mesh — one
 * draw call — rigidly skinned: every part (thigh, shin, arm, gun…) is built
 * in its own joint's space and rides one bone, so the skeleton is just a
 * scene graph of joints the rig poses each frame: a run cycle whose feet
 * stay planted while the ground passes under them (two-bone leg IK), an idle
 * sway and head scan, a raise-and-aim firing pose with recoil, a topple
 * (outward, clear of the others) when the squad's HP drops a robot, a step
 * aside out of a vehicle's path, hops into and drops out of a Condor, and a
 * seated pose for riding in its bay (standing to face the ramp for a drop).
 *
 * World units are tiles; robots are modelled at map scale (no unitScale).
 * Robots face north (-Z) with their origin on the ground between the feet.
 *
 * (models.ts imports this module and this one imports models.ts: nothing
 * here may touch an import at module load, only inside functions.)
 */
export { ik } from "./gait";
export { RIDER_SCALE, SquadRig } from "./rig";
export { botSpec, J, type BotKind } from "./spec";
export { baySeats, botHeight, botStatic, squadStatic } from "./statics";
export type { Footprint, RigState } from "./types";
