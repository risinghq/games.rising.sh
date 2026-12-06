// The valley: instanced vegetation for the far country, and the regions beyond the village.
// Regions: Southfields, the Wisp Fen, the Barrow Downs, the Gloamwood, the eastern orchards,
// the north watch and the hilltop beacons.
//
// Each vegetation kind is a handful of variant meshes built once. Every planted copy is an
// instance, grouped per 64 m tile so the far woods still frustum-cull.
import type * as THREE from "three";
import type { CoreEmitRecord } from "../core/geometry/builder.js";
import type { CoreCollider } from "../core/physics.js";

export type RegionPoint = [number, number];

interface RegionVegCanopy {
  y: number;
  c: number;
  r: number;
  pine?: number;
}

interface RegionCanopy {
  x: number;
  y: number;
  z: number;
  c: number;
  r: number;
  pine?: number;
}

// What a kind's `make` callback reports: trunk radius and height for the collider, and the
// canopy that shades the ground beneath it.
export interface RegionVegMeta {
  r?: number;
  h?: number;
  canopy?: RegionVegCanopy;
}

export interface RegionVegInstance {
  x: number;
  y: number;
  z: number;
  s: number;
  ry: number;
  c: number | THREE.Color;
  mesh?: THREE.InstancedMesh;
  i?: number;
}

export type RegionVegBuiltInstance = RegionVegInstance & {
  mesh: THREE.InstancedMesh;
  i: number;
};

interface RegionVegGroup {
  kind: string;
  v: number;
  list: RegionVegInstance[];
}

export interface RegionPlantOpts {
  v?: number;
  y?: number;
  dy?: number;
  ry?: number;
  c?: number | THREE.Color;
  col?: boolean;
  leaves?: boolean;
}

export interface RegionVegRecord {
  x: number;
  z: number;
  r: number;
  recs: CoreEmitRecord[];
  cols: CoreCollider[];
  canopies: RegionCanopy[];
  hid: number;
  inst: RegionVegBuiltInstance;
}

export const IVEG: {
  kinds: Map<string, THREE.BufferGeometry[]>;
  groups: Map<string, RegionVegGroup>;
  meta: Map<string, RegionVegMeta[]>;
  meshes: THREE.InstancedMesh[];
} = { kinds: new Map(), groups: new Map(), meta: new Map(), meshes: [] };
