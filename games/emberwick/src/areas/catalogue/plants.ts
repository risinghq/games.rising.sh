// ---- plants from the valley's own instanced kinds, gathered per object and drawn as instances ----
import * as THREE from "three";
import { R, TAU, UPV, V3, rnd } from "../../core/shared.js";
import { addCircW } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { CANOPIES } from "../../registry/scene.js";
import { IVEG } from "../../vegetation/vegetation-types.js";
import type { EditorHandle } from "../types.js";

const PLANT_SINK = -0.05;
const PLANT_TINT_SPREAD = 0.16;
const PLANT_COLLIDER_DEPTH = 1;
const PLANT_DEFAULT_HEIGHT = 3;

interface PlantOptions {
  v?: number;
  y?: number;
  dy?: number;
  ry?: number;
  c?: number;
  col?: boolean;
  leaves?: boolean;
}

export function aPlant(
  h: EditorHandle,
  kind: string,
  x: number,
  z: number,
  s = 1,
  o: PlantOptions = {},
): void {
  const variants = IVEG.kinds.get(kind);
  if (!variants) return;
  const variant = o.v ?? Math.floor(R() * variants.length);
  const meta = IVEG.meta.get(kind)![variant];
  if (!meta) return;
  const y = o.y ?? terrainH(x, z);
  const key = kind + ":" + variant;
  let list = h.plants.get(key);
  if (!list) h.plants.set(key, (list = []));
  list.push({
    x,
    y: y + (o.dy ?? PLANT_SINK),
    z,
    s,
    ry: o.ry ?? rnd(0, TAU),
    c: o.c ?? 1 + (R() - 0.5) * PLANT_TINT_SPREAD,
  });
  if (o.col !== false && meta.r) {
    addCircW(
      x,
      z,
      meta.r * s,
      y - PLANT_COLLIDER_DEPTH,
      y + (meta.h || PLANT_DEFAULT_HEIGHT) * s,
    );
  }
  if (meta.canopy && o.leaves !== false) {
    CANOPIES.push({
      x,
      y: y + meta.canopy.y * s,
      z,
      c: meta.canopy.c,
      r: meta.canopy.r * s,
      pine: meta.canopy.pine,
    });
  }
}

export function flushPlants(h: EditorHandle, material: THREE.Material): void {
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new V3();
  const position = new V3();
  const tint = new THREE.Color();
  for (const [key, list] of h.plants) {
    const [kind, variant] = key.split(":");
    if (!kind || !variant) continue;
    const geometry = IVEG.kinds.get(kind)![+variant];
    if (!geometry) continue;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((item, i) => {
      rotation.setFromAxisAngle(UPV, item.ry);
      scale.set(item.s, item.s, item.s);
      position.set(item.x, item.y, item.z);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
      mesh.setColorAt(i, tint.setRGB(item.c, item.c, item.c));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
    mesh.userData.keepGeo = true;
    h.group!.add(mesh);
  }
  h.plants.clear();
}
