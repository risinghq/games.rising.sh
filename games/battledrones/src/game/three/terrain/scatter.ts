import * as THREE from "three";
import { Terrain, type World } from "@/sim/types";
import { Canopy } from "../canopy";
import { canopyMat, fogged, modelMat } from "../materials";
import { patchCrag } from "./glsl";
import type { Heightfield } from "./heights";
import type { BiomeLook } from "./look";
import { cragGeometry, hash, treeGeos, type CragSpot } from "./props";
import type { Stone } from "./stone";
import type { PaintedColors } from "./tex";

/** A scattered prop: ground position, scale, turn and geometry variant (and how far it sinks in). */
interface Spot {
  x: number;
  y: number;
  s: number;
  r: number;
  v: number;
  sink?: number;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Instanced copies of a few geometry variants at (x, y, scale, rot) spots: each variant's mesh and its spots, slot by slot. */
function scatter<S extends Spot>(
  group: THREE.Group,
  field: Heightfield,
  geos: THREE.BufferGeometry[],
  spots: S[],
  mat: THREE.Material = modelMat("normal"),
  shadows = true,
): { mesh: THREE.InstancedMesh; spots: S[] }[] {
  const out: { mesh: THREE.InstancedMesh; spots: S[] }[] = [];
  geos.forEach((geo, v) => {
    const mine = spots.filter((p) => p.v % geos.length === v);
    if (mine.length === 0) return;
    const mesh = new THREE.InstancedMesh(geo, mat, mine.length);
    const m = new THREE.Matrix4();
    mine.forEach((p, i) => {
      _quat.setFromAxisAngle(UP, p.r);
      m.compose(
        _pos.set(p.x, field.heightAt(p.x, p.y) - (p.sink ?? 0.02), p.y),
        _quat,
        _scale.set(p.s, p.s, p.s),
      );
      mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    out.push({ mesh, spots: mine });
  });
  return out;
}

/** The woods: a few instanced trees per forest tile. Null if the map has none. */
export function buildTrees(
  group: THREE.Group,
  world: World,
  field: Heightfield,
): Canopy | null {
  const spots: Spot[] = [];
  for (let i = 0; i < world.terrain.length; i++) {
    if (world.terrain[i] !== Terrain.Forest) continue;
    const tx = i % world.width;
    const ty = Math.floor(i / world.width);
    const n = 2 + (hash(i, 1) < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      spots.push({
        x: tx + 0.2 + hash(i, 10 + k) * 0.6,
        y: ty + 0.2 + hash(i, 20 + k) * 0.6,
        s: 0.75 + hash(i, 30 + k) * 0.45,
        r: hash(i, 40 + k) * Math.PI * 2,
        v: Math.floor(hash(i, 50 + k) * 6),
      });
    }
  }
  if (!spots.length) return null;
  return new Canopy(
    world.width,
    world.height,
    scatter(group, field, treeGeos(world.biome), spots, canopyMat()),
  );
}

/**
 * Rock crags over the outcrops (bigger in their hearts, smaller at the
 * rims) and a few loose boulders on open ground, all one merged mesh in
 * the biome's rock material, coloured from the painted rock under each so
 * they belong to the art.
 */
export function buildRocks(
  group: THREE.Group,
  world: World,
  field: Heightfield,
  look: BiomeLook,
  stone: Stone | null,
  painted: PaintedColors | null,
): void {
  const crags = stone?.crags ?? null;
  const spots = rockSpots(world, field, look, !!stone, painted);
  const geo = cragGeometry(spots, world.biome, !!crags);
  if (!geo) return;
  const mesh = new THREE.Mesh(geo, cragMaterial(look, crags));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/** What a rock spot reads: the ground under it, the biome's stone colour and the painted colour beneath. */
interface RockSite {
  field: Heightfield;
  rockCol: THREE.Color;
  painted: PaintedColors | null;
  tmp: THREE.Color;
}

/** A crag on some rock tiles, a boulder on a few open ones, tile by tile. */
function rockSpots(
  world: World,
  field: Heightfield,
  look: BiomeLook,
  walled: boolean,
  painted: PaintedColors | null,
): CragSpot[] {
  const site: RockSite = {
    field,
    rockCol: new THREE.Color(look.rock),
    painted,
    tmp: new THREE.Color(),
  };
  // the share of rock tiles that get a crag, in the outcrops' hearts and at their rims (with the rock
  // material on the cliff walls carrying the outcrop, fewer: accents, not a rubble field)
  const [inHeart, atRim] = walled ? [0.4, 0.3] : [0.55, 0.4];
  const spots: CragSpot[] = [];
  for (let i = 0; i < world.terrain.length; i++) {
    const t = world.terrain[i];
    const tx = i % world.width;
    const ty = Math.floor(i / world.width);
    if (t === Terrain.Rock) {
      const heart = rockNeighbours(world, tx, ty) >= 7;
      if (hash(i, 2) < 1 - (heart ? inHeart : atRim)) continue;
      spots.push(cragSpot(site, i, tx, ty, heart));
    } else if (
      (t === Terrain.Rough || t === Terrain.Ground) &&
      hash(i, 8) < 0.012
    )
      spots.push(boulderSpot(site, i, tx, ty));
  }
  return spots;
}

/** How many of a tile's eight neighbours are rock. */
function rockNeighbours(world: World, tx: number, ty: number): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if ((dx || dy) && isRock(world, tx + dx, ty + dy)) n++;
  return n;
}

function isRock(world: World, tx: number, ty: number): boolean {
  return (
    tx >= 0 &&
    ty >= 0 &&
    tx < world.width &&
    ty < world.height &&
    world.terrain[ty * world.width + tx] === Terrain.Rock
  );
}

/** A crag on a rock tile, bigger in an outcrop's heart, tinted by the painted rock under it. */
function cragSpot(
  site: RockSite,
  i: number,
  tx: number,
  ty: number,
  heart: boolean,
): CragSpot {
  const [x, y] = crown(site.field, i, tx, ty);
  const s = heart ? 0.5 + hash(i, 5) * 0.35 : 0.34 + hash(i, 5) * 0.22;
  const k = hash(i, 7);
  return {
    x,
    y,
    s,
    rot: hash(i, 6) * Math.PI * 2,
    h: seat(site.field, x, y, s * 0.45) - 0.05,
    tint:
      site.painted?.at(x, y, site.tmp, 0.75)?.clone() ?? site.rockCol.clone(),
    kind: k < 0.5 ? 0 : k < 0.82 ? 1 : 2,
    seed: i,
  };
}

/**
 * The highest of a few spots in a tile: a crag crowns it, so it stands on the outcrop's peaks
 * rather than drowning in a hollow of its craggy heightfield.
 */
function crown(
  field: Heightfield,
  i: number,
  tx: number,
  ty: number,
): [number, number] {
  let x = tx + 0.5;
  let y = ty + 0.5;
  for (let k = 0; k < 5; k++) {
    const cx = tx + 0.5 + (hash(i, 3 + k * 7) - 0.5) * 0.6;
    const cy = ty + 0.5 + (hash(i, 4 + k * 7) - 0.5) * 0.6;
    if (k === 0 || field.heightAt(cx, cy) > field.heightAt(x, y)) {
      x = cx;
      y = cy;
    }
  }
  return [x, y];
}

/** A loose boulder: the biome's stone, warmed by the ground it sits in. */
function boulderSpot(
  site: RockSite,
  i: number,
  tx: number,
  ty: number,
): CragSpot {
  const x = tx + 0.5;
  const y = ty + 0.5;
  const s = 0.24 + hash(i, 9) * 0.22;
  const tint = site.rockCol.clone();
  const under = site.painted?.at(x, y, site.tmp, 1);
  if (under) tint.lerp(under, 0.35);
  return {
    x,
    y,
    s,
    rot: hash(i, 6) * 6,
    h: low(site.field, x, y, s * 0.45) - 0.04,
    tint,
    kind: 3,
    seed: i,
  };
}

/** The lowest ground at a point and four points r around it. */
function low(field: Heightfield, x: number, y: number, r: number): number {
  return Math.min(
    field.heightAt(x, y),
    field.heightAt(x + r, y),
    field.heightAt(x - r, y),
    field.heightAt(x, y + r),
    field.heightAt(x, y - r),
  );
}

/**
 * A crag stands between the lowest point under it and its middle: proud of the craggy paint (on a
 * narrow ridge, seated on the lowest point, all but its cap would drown in the heightfield).
 */
function seat(field: Heightfield, x: number, y: number, r: number): number {
  return (low(field, x, y, r) + field.heightAt(x, y)) / 2;
}

/** Textured: stone, not painted metal — matte (obsidian a little glassy), lit and fogged like the rest. */
function cragMaterial(
  look: BiomeLook,
  crags: Stone["crags"] | null,
): THREE.Material {
  if (!crags) return modelMat("normal");
  return fogged(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: look.stone.rough,
      metalness: 0,
    }),
    { key: "crag", also: (s) => patchCrag(s, crags) },
  );
}
