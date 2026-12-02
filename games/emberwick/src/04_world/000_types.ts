// ============================================================================
//  Environment: renderer, sky, sun/moon, terrain, water, vegetation
// ============================================================================
interface GeomCircle { x: number; z: number; r: number }
interface GeomCanopy extends GeomCircle { y: number; c: GeomColor; pine?: number }
interface GeomPath { w: number; pts: GeomVec2[]; minx: number; maxx: number; minz: number; maxz: number }
interface GeomGrassState {
  n: number; tiles: number; scale: number;
  geo: THREE.BufferGeometry | null; mat: THREE.Material | null;
  fgeo: THREE.BufferGeometry | null; fmat: THREE.Material | null;
  map: Map<string, THREE.InstancedMesh>; fmap: Map<string, THREE.InstancedMesh>;
}
type GeomEmitRecord = [Batch, number, number];
interface GeomCollider { off?: boolean }
interface GeomBaseVeg {
  x: number; z: number; r: number; hid: number;
  recs: GeomEmitRecord[]; cols: GeomCollider[]; canopies: GeomCanopy[];
  inst?: { mesh: THREE.InstancedMesh; i: number };
  saved?: THREE.Matrix4 | Map<Batch, ArrayLike<number>>;
}
interface GeomBuildingBounds { n: number; list: Array<{ fp: GeomVec2[]; minx: number; maxx: number; minz: number; maxz: number }> }
type GeomTreeType = 'oak' | 'pine' | 'birch' | 'apple' | 'maple' | string;
interface GeomTreeOptions { y?: number }
