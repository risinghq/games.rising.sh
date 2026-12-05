// ============================================================================
//  Environment: renderer, sky, sun/moon, terrain, water, vegetation
// ============================================================================
import * as THREE from "three";
import { Batch } from "../core/geometry/batches.js";
import { GeomColor, GeomVec2 } from "../props/context.js";

export interface GeomCircle {
  x: number;
  z: number;
  r: number;
}
export interface GeomCanopy extends GeomCircle {
  y: number;
  c: GeomColor;
  pine?: number;
}
export interface GeomPath {
  w: number;
  pts: GeomVec2[];
  minx: number;
  maxx: number;
  minz: number;
  maxz: number;
}
export interface GeomGrassState {
  n: number;
  tiles: number;
  scale: number;
  geo: THREE.BufferGeometry | null;
  mat: THREE.Material | null;
  fgeo: THREE.BufferGeometry | null;
  fmat: THREE.Material | null;
  map: Map<string, THREE.InstancedMesh>;
  fmap: Map<string, THREE.InstancedMesh>;
}
type GeomEmitRecord = [Batch, number, number];
interface GeomCollider {
  off?: boolean;
}
export interface GeomBaseVeg {
  x: number;
  z: number;
  r: number;
  hid: number;
  recs: GeomEmitRecord[];
  cols: GeomCollider[];
  canopies: GeomCanopy[];
  inst?: { mesh: THREE.InstancedMesh; i: number };
  saved?: THREE.Matrix4 | Map<Batch, ArrayLike<number>>;
}
export interface GeomBuildingBounds {
  n: number;
  list: Array<{
    fp: GeomVec2[];
    minx: number;
    maxx: number;
    minz: number;
    maxz: number;
  }>;
}
type GeomTreeType = "oak" | "pine" | "birch" | "apple" | "maple" | string;
export interface GeomTreeOptions {
  y?: number;
}
