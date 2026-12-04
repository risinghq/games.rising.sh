import type * as THREE from "three";

/** A robot travelling off its slot: dropped from a Condor, or hopping aboard one. */
export interface Trip {
  from: THREE.Vector3;
  /** Squad-space destination; null = its formation slot. */
  to: THREE.Vector3 | null;
  t: number;
  dur: number;
  /** Peak height of the hop above the straight line (0: a plain fall). */
  arc: number;
  /** Boarding: shrinks into the bay and is gone at the end. */
  away: boolean;
  /** Dropping: its size at the start (a rider, seated small, grows to its size on the map as it jumps). */
  s0: number;
}

export interface Bot {
  b: THREE.Bone[];
  slot: [number, number];
  seat: { x: number; y: number; z: number; yaw: number } | null;
  /** Walk phase (rad) and this robot's cadence and idle quirks. */
  phase: number;
  rate: number;
  seed: number;
  /** On its feet (or in its seat). */
  up: boolean;
  /** ms since it began to fall (-1 while up); topple axes. */
  fallT: number;
  fallX: number;
  fallZ: number;
  landed: boolean;
  recoil: number;
  aim: number;
  look: number;
  yaw: number;
  scale: number;
  /** Pop-in progress (≤ 0 waits, 1 settled). */
  pop: number;
  trip: Trip | null;
  /** Gone (boarded, or sunk away after falling). */
  gone: boolean;
  /** Stepped off its slot, out of a vehicle's way (squad space). */
  px: number;
  pz: number;
}

export interface RigState {
  /** Frame time, ms. */
  dt: number;
  /** Ground speed of the squad, tiles/s (turning on the spot counts too). */
  speed: number;
  /** Fighting: weapons up (0 or 1). */
  aim: number;
  /** Aim elevation (rad, + up): troopers firing at aircraft point their rifles up. */
  pitch: number;
  /** Robots the squad has standing (squadAlive). */
  alive: number;
  /** Absolute ground height at world (x, z), so each robot stands on the terrain under it. */
  ground?: (x: number, z: number) => number;
  /** Riders only: stood up off the benches facing the ramp, ready to drop (0–1). */
  ready?: number;
  /** Vehicles close by: robots step aside out of their hulls (see Footprint). */
  avoid?: Footprint[];
}

/** A vehicle's hull on the ground: centre and heading (world, unit vector), half-length and half-width (tiles). */
export interface Footprint {
  x: number;
  z: number;
  fx: number;
  fz: number;
  hl: number;
  hw: number;
}

