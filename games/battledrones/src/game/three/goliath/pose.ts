/** What the rig is told each frame (render/goliath/ works it out from the sim). */
export interface GoliathPose {
  /** Frame time, ms (the walk and recoil clocks). */
  dt: number;
  /** Ground speed, tiles/s (turning on the spot counts too): the stride's cadence. */
  speed: number;
  /** Anchoring, each 0–1: body down on its hydraulics with the legs splayed, spikes driven, hopper and crane unfolded. */
  lower: number;
  spikes: number;
  unfold: number;
  /** Torso twist over the hips (rad, three.js: + turns it left). */
  yaw: number;
  /** Body lean (rad): pitch (+ nose up) from the ground ahead and behind. */
  pitch: number;
  /** Arm cannons hanging limp (0 raised … 1 drooped): cannons offline. */
  droop: number;
  /** Mortar pods tipped from their rest pitch (rad: − sags, + cycles up). */
  pods: number;
  /** The eye lit (≥ 0.5) or dark. */
  eye: number;
  /** Off the ground under its Condors: legs hanging (0–1). */
  hang: number;
  /** Crane slew while it works, anchored (rad). */
  crane: number;
  /** Idle head scan (rad). */
  look: number;
  /** Robot Love: the eye glows pink (≥ 0.5), the arms reach out to the other (0–1), the head bows shyly (rad). */
  love?: number;
  hug?: number;
  nod?: number;
  /** World ground height at (x, z), so each foot stands on the terrain under it. */
  ground?: (x: number, z: number) => number;
}

export const REST: GoliathPose = {
  dt: 0,
  speed: 0,
  lower: 0,
  spikes: 0,
  unfold: 0,
  yaw: 0,
  pitch: 0,
  droop: 0,
  pods: 0,
  eye: 1,
  hang: 0,
  crane: 0,
  look: 0,
};
