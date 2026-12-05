import * as THREE from "three";
import type { World } from "../../../sim/types";
import { fogged } from "../materials";
import { patchLiquid, type EdgeUniforms, type LiquidUniforms } from "./glsl";
import type { Heightfield } from "./heights";
import { FLAT, WATER_LEVEL, type BiomeLook } from "./look";

/** Cell size of the water mesh (tiles). */
const STEP = 0.5;

/** The water (or lava, or icy sea): a skin of quads over every wet cell, and the rivers' run into the skirt. */
export function buildWater(
  group: THREE.Group,
  world: World,
  field: Heightfield,
  look: BiomeLook,
  edge: EdgeUniforms,
  time: { value: number },
): void {
  const geometry = waterGeometry(world, field);
  if (!geometry) return;
  const lava = look.liquid === 1;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: lava ? 0.92 : look.liquid === 2 ? 0.34 : 0.24,
    metalness: 0,
    transparent: !lava,
    depthWrite: lava,
  });
  const uniforms: LiquidUniforms = {
    ...edge,
    uShallow: { value: new THREE.Color(look.shallow) },
    uDeep: { value: new THREE.Color(look.deep) },
    uAbyss: {
      value:
        look.abyss !== undefined
          ? new THREE.Color(look.abyss)
          : new THREE.Color(look.deep).multiplyScalar(0.55),
    },
    uMode: { value: look.liquid },
    uWT: time,
  };
  const water = fogged(mat, {
    key: `water${look.liquid}`,
    clouds: !lava,
    also: (s) => patchLiquid(s, uniforms),
  });
  const mesh = new THREE.Mesh(geometry, water);
  mesh.receiveShadow = !lava;
  mesh.renderOrder = 2;
  group.add(mesh);
}

/** Which cells of the map hold water: any whose lowest sampled corner or middle is under the water line. */
function wetCells(field: Heightfield, cols: number, rows: number): Uint8Array {
  const wet = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = i * STEP;
      const z = j * STEP;
      const lo = Math.min(
        field.heightAt(x, z),
        field.heightAt(x + STEP, z),
        field.heightAt(x, z + STEP),
        field.heightAt(x + STEP, z + STEP),
        field.heightAt(x + STEP / 2, z + STEP / 2),
      );
      wet[j * cols + i] = lo < WATER_LEVEL - 0.005 ? 1 : 0;
    }
  return wet;
}

function waterGeometry(
  world: World,
  field: Heightfield,
): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const depth: number[] = [];
  const idx: number[] = [];
  const keyOf = new Map<number, number>();
  const vert = (x: number, z: number) => {
    const key = Math.round((x + FLAT) * 2) * 10007 + Math.round((z + FLAT) * 2);
    let k = keyOf.get(key);
    if (k === undefined) {
      k = pos.length / 3;
      keyOf.set(key, k);
      pos.push(x, WATER_LEVEL, z);
      depth.push(WATER_LEVEL - field.landAt(x, z));
    }
    return k;
  };
  const cols = Math.round(world.width / STEP);
  const rows = Math.round(world.height / STEP);
  const wet = wetCells(field, cols, rows);
  // the rivers carry on into the skirt (a skirt cell is wet if the cell it mirrors is) until
  // its flattening land rises over them, FLAT tiles out; the shader thins them away before that
  const cell = (k: number, n: number) =>
    k < 0 ? -k - 1 : k >= n ? 2 * n - k - 1 : k;
  const skirt = Math.round(FLAT / STEP);
  for (let j = -skirt; j < rows + skirt; j++)
    for (let i = -skirt; i < cols + skirt; i++) {
      if (!wet[cell(j, rows) * cols + cell(i, cols)]) continue;
      const x = i * STEP;
      const z = j * STEP;
      const a = vert(x, z);
      const b = vert(x + STEP, z);
      const c = vert(x, z + STEP);
      const d = vert(x + STEP, z + STEP);
      idx.push(a, c, b, b, c, d);
    }
  if (idx.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
