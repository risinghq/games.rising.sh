// Fires the lantern can draw from or kindle: the registry the props, regions and magic share.
import type * as THREE from "three";
import type { CoreEmitter } from "./emitters.js";
import type { Building } from "./geometry/building_state.js";
import type { GeomColor } from "./geometry/types.js";

interface RegionFireSource {
  p: THREE.Vector3;
  s: number;
  b: Building | null;
  f: number;
  ug: boolean;
  kf: RegionKFire;
  forge: boolean;
}

export interface RegionKFire {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  s: number;
  lit: boolean;
  b?: Building | null;
  f?: number;
  ug?: boolean;
  zone?: string | null;
  color?: GeomColor;
  int?: number;
  range?: number;
  label?: string;
  memory?: string;
  teach?: boolean;
  locked?: string;
  wayfire?: boolean;
  beacon?: boolean;
  puzzle?: number;
  hidden?: boolean;
  mesh?: THREE.Mesh;
  e?: CoreEmitter;
  base?: number;
  src?: RegionFireSource;
  small?: boolean;
  wasLit?: boolean;
}

export interface RegionKFireOpts {
  s?: number;
  lit?: boolean;
  b?: Building | null;
  f?: number;
  ug?: boolean;
  zone?: string | null;
  color?: GeomColor;
  int?: number;
  range?: number;
  label?: string;
  memory?: string;
  teach?: boolean;
  locked?: string;
  wayfire?: boolean;
  beacon?: boolean;
  hidden?: boolean;
}

export const KFIRES: RegionKFire[] = []; // fires the lantern can draw from or kindle: {id, kind, x, y, z, s, lit, ...}
export function kfire(
  id: string,
  kind: string,
  x: number,
  y: number,
  z: number,
  o: RegionKFireOpts = {},
) {
  const f = { id, kind, x, y, z, s: o.s ?? 1, lit: !!o.lit, ...o };
  KFIRES.push(f);
  return f;
}
