import * as THREE from "three";
import { R, TAU, UPV, V3, rnd } from "../core/shared.js";
import { worldMat } from "../core/materials/world-material.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { addCircW } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { withLocal } from "../core/geometry/building-state.js";
import { CANOPIES, scene } from "../registry/scene.js";
import { BASEVEG } from "../world/vegetation-state.js";
import type {
  RegionPlantOpts,
  RegionVegBuiltInstance,
  RegionVegInstance,
  RegionVegMeta,
  RegionVegRecord,
} from "./vegetation-types.js";
import { IVEG } from "./vegetation-types.js";

const VEG_TILE_SIZE = 64;
const VEG_DEFAULT_SINK = -0.05;
const VEG_COLOR_JITTER = 0.16;
const VEG_DEFAULT_RADIUS = 0.6;
const VEG_DEFAULT_COLLIDER_HEIGHT = 3;

// Build the variant meshes of one kind. Each variant draws into its own batch.
export function vegKind(
  name: string,
  variantCount: number,
  make: (v: number) => RegionVegMeta | void,
) {
  const geometries: THREE.BufferGeometry[] = [];
  const metas: RegionVegMeta[] = [];
  const previousOcclusion = B.occ;

  for (let variant = 0; variant < variantCount; variant++) {
    const batch = new Batch();
    let meta: RegionVegMeta = {};
    withLocal(() => {
      B.to(batch);
      B.occ = 1;
      meta = make(variant) || {};
    });
    geometries.push(batch.toGeometry());
    metas.push(meta);
  }

  B.occ = previousOcclusion;
  IVEG.kinds.set(name, geometries);
  IVEG.meta.set(name, metas);
}

// Ground radius used to hide a plant when something is built over it.
function vegFootprintRadius(meta: RegionVegMeta, scale: number): number {
  if (meta.canopy) return meta.canopy.r * scale;
  if (meta.r) return meta.r * 2 * scale;
  return VEG_DEFAULT_RADIUS * scale;
}

export function plant(
  kind: string,
  x: number,
  z: number,
  s = 1,
  o: RegionPlantOpts = {},
) {
  const variants = IVEG.kinds.get(kind);
  if (!variants) return null;

  const variant = o.v ?? Math.floor(R() * variants.length);
  const meta = IVEG.meta.get(kind)![variant]!;
  const tileKey = `${kind}:${variant}:${Math.floor(x / VEG_TILE_SIZE)},${Math.floor(z / VEG_TILE_SIZE)}`;
  const group = IVEG.groups.get(tileKey) ?? { kind, v: variant, list: [] };
  IVEG.groups.set(tileKey, group);

  const groundY = o.y ?? terrainH(x, z);
  const instance: RegionVegInstance = {
    x,
    y: groundY + (o.dy ?? VEG_DEFAULT_SINK),
    z,
    s,
    ry: o.ry ?? rnd(0, TAU),
    c: o.c ?? 1 + (R() - 0.5) * VEG_COLOR_JITTER,
  };
  group.list.push(instance);

  const record: RegionVegRecord = {
    x,
    z,
    r: vegFootprintRadius(meta, s),
    recs: [],
    cols: [],
    canopies: [],
    hid: 0,
    inst: instance as RegionVegBuiltInstance,
  };
  if (o.col !== false && meta.r) {
    const colliderTop = groundY + (meta.h || VEG_DEFAULT_COLLIDER_HEIGHT) * s;
    record.cols.push(addCircW(x, z, meta.r * s, groundY - 1, colliderTop));
  }
  if (meta.canopy && o.leaves !== false) {
    const canopy = {
      x,
      y: groundY + meta.canopy.y * s,
      z,
      c: meta.canopy.c,
      r: meta.canopy.r * s,
      pine: meta.canopy.pine,
    };
    CANOPIES.push(canopy);
    record.canopies.push(canopy);
  }
  BASEVEG.push(record);
  return instance;
}

// Turn every planted group into one InstancedMesh and clear the planting list.
export function buildIVeg() {
  const material = worldMat({ rough: 0.9 });
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new V3();
  const position = new V3();
  const color = new THREE.Color();

  for (const group of IVEG.groups.values()) {
    const geometry = IVEG.kinds.get(group.kind)![group.v]!;
    const mesh = new THREE.InstancedMesh(geometry, material, group.list.length);
    group.list.forEach((instance: RegionVegInstance, index: number) => {
      instance.mesh = mesh;
      instance.i = index;
      rotation.setFromAxisAngle(UPV, instance.ry);
      scale.set(instance.s, instance.s, instance.s);
      position.set(instance.x, instance.y, instance.z);
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
      if (typeof instance.c === "number")
        color.setRGB(instance.c, instance.c, instance.c);
      else color.copy(instance.c);
      mesh.setColorAt(index, color);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    IVEG.meshes.push(mesh);
  }
  IVEG.groups.clear();
}
