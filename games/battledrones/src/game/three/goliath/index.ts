/**
 * The Goliath: a giant two-legged walking mech in the vehicles' painted
 * style, half again as tall as an HQ. Gunmetal armour on dark joints, big
 * team-colour shoulder pauldrons, mortar pods and a deck plate that read from
 * the tilted top-down camera, one amber cyclops eye (the laser), an arm
 * cannon for each forearm and a pair of machine guns under the chest. On its
 * back ride the scrap hopper and a folding crane arm; four stabiliser spikes
 * hang at its hips like skirt armour.
 *
 * Every part is built in its own joint's space (lower-body, upper-body,
 * weapons, backpack) and the joints (skeleton) are a plain scene graph the
 * rig poses each frame: a heavy walk on planted feet (the infantry's
 * two-bone leg IK, cadence from ground speed, body tilted to the ground under
 * each foot), the anchoring stance (body down on its hydraulics, legs
 * splayed, spikes driven, hopper and crane unfolded), arms that droop and
 * pods that sag as weapons go offline, a torso that twists to its target,
 * recoil per weapon. A few draw calls per Goliath, no skinning: there are
 * only ever a handful on the map.
 *
 * `bake()` freezes a pose into one plain geometry, and only the parts asked
 * for: the model gallery's statue, unitDef's hull, and the half-built mech
 * on the Gantry's cradle at each stage (GANTRY_STAGES), the same parts the
 * finished Goliath walks off with.
 *
 * Model units are about tiles (unitScale scales the whole rig). Like every
 * unit it faces north (-Z) with its origin on the ground between its feet.
 *
 * (models.ts imports this module and this one imports models.ts: nothing
 * here may touch an import at module load, only inside functions.)
 */
export { type GoliathPose } from "./pose";
export { GoliathRig } from "./rig";
export {
  GANTRY_STAGES,
  GOLIATH_RIG,
  type GoliathGun,
  type GoliathJoint,
  type GoliathPart,
} from "./skeleton";
export { gantryStage, goliathStatic } from "./statics";
