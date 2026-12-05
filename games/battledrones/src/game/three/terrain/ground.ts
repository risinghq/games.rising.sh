import * as THREE from "three";
import { Terrain, type World } from "../../../sim/types";
import { fogged } from "../materials";
import { patchGround, type EdgeUniforms, type GroundUniforms } from "./glsl";
import type { Heightfield } from "./heights";
import { reflect } from "./heights";
import {
  FALLBACK,
  NEAR,
  NEAR_LINES,
  RES,
  SKIRT,
  type BiomeLook,
  type TerrainArt,
} from "./look";
import { hash } from "./props";
import { wallInputs, type Stone } from "./stone";
import type { PaintedColors } from "./tex";

export interface GroundSources {
  world: World;
  field: Heightfield;
  look: BiomeLook;
  edge: EdgeUniforms;
  stone: Stone | null;
  art: TerrainArt | null;
  painted: PaintedColors | null;
}

/** The mesh data of one painted chunk: its own cells, plus the near-skirt cells that mirror into it. */
interface Chunk {
  idx: number[];
  pos: number[];
  nor: number[];
  uv: number[];
  col: number[];
  stone: number[];
  steep: number[];
  tex: THREE.Texture | null;
  x0: number;
  z0: number;
  w: number;
  h: number;
}

/** Step of the central differences that give the ground's normals. */
const NORMAL_STEP = 0.12;
/** Painted px per tile when there is no art. */
const DEFAULT_PX_PER_TILE = 48;

/**
 * Grid lines along one axis of length L: the lattice inside the map, the near
 * skirt outside (fine at the edge, coarser as it flattens), plus the mirror
 * images of chunk seams there so no skirt cell straddles two painted chunks.
 */
function gridLines(L: number, chunkTiles: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= L * RES; i++) out.push(i / RES);
  const far = [
    ...Array.from({ length: RES }, (_, k) => (k + 1) / RES),
    ...NEAR_LINES,
  ];
  for (let s = chunkTiles; s < L; s += chunkTiles) far.push(s, L - s);
  for (const d of far) if (d > 0 && d <= NEAR) out.push(-d, L + d);
  out.sort((a, b) => a - b);
  return out.filter((v, i) => i === 0 || v - out[i - 1]! > 1e-4);
}

/** The biome's open ground (linear): the painted ground tiles' average, else the flat fallback. */
function openGround(world: World, painted: PaintedColors | null): THREE.Color {
  const out = new THREE.Color(FALLBACK[Terrain.Ground]!);
  if (!painted) return out;
  const c = new THREE.Color();
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < world.terrain.length; i++) {
    if (world.terrain[i] !== Terrain.Ground) continue;
    if (
      !painted.at((i % world.width) + 0.5, Math.floor(i / world.width) + 0.5, c)
    )
      return out;
    r += c.r;
    g += c.g;
    b += c.b;
    n++;
  }
  return n ? out.setRGB(r / n, g / n, b / n) : out;
}

/** The ground's grid, its vertices worked out once however many chunk meshes share a grid point. */
class GroundGrid {
  private readonly cols: number;
  /** Height and normal per grid point (NaN height: not yet worked out). */
  private readonly samples: Float32Array;
  /** Each grid point's vertex in the chunk that last used it (a point on a chunk boundary is simply repeated). */
  private readonly slot: Int32Array;
  private readonly owner: Int32Array;
  private readonly wall = new Float32Array(5);
  private readonly fallback = new THREE.Color();

  constructor(
    private src: GroundSources,
    readonly xs: number[],
    readonly zs: number[],
    private pxPerTile: number,
  ) {
    this.cols = xs.length;
    const points = xs.length * zs.length;
    this.samples = new Float32Array(points * 4).fill(NaN);
    this.slot = new Int32Array(points);
    this.owner = new Int32Array(points).fill(-1);
  }

  private sample(key: number, x: number, z: number): void {
    const e = NORMAL_STEP;
    const land = (px: number, pz: number) => this.src.field.landAt(px, pz);
    const dx = land(x + e, z) - land(x - e, z);
    const dz = land(x, z + e) - land(x, z - e);
    const inv = 1 / Math.hypot(dx / (2 * e), 1, dz / (2 * e));
    this.samples[key * 4] = land(x, z);
    this.samples[key * 4 + 1] = (-dx / (2 * e)) * inv;
    this.samples[key * 4 + 2] = inv;
    this.samples[key * 4 + 3] = (-dz / (2 * e)) * inv;
  }

  /** The index of grid point (i, j) among `chunk`'s vertices, adding it on first use. */
  vertex(chunk: Chunk, chunkIndex: number, i: number, j: number): number {
    const key = j * this.cols + i;
    if (this.owner[key] === chunkIndex) return this.slot[key]!;
    const k = chunk.pos.length / 3;
    this.owner[key] = chunkIndex;
    this.slot[key] = k;
    const x = this.xs[i]!;
    const z = this.zs[j]!;
    if (Number.isNaN(this.samples[key * 4])) this.sample(key, x, z);
    const s = this.samples;
    chunk.pos.push(x, s[key * 4]!, z);
    chunk.nor.push(s[key * 4 + 1]!, s[key * 4 + 2]!, s[key * 4 + 3]!);
    const { world, stone } = this.src;
    const sx = reflect(x, world.width);
    const sz = reflect(z, world.height);
    if (stone) {
      wallInputs(
        world,
        stone.tints,
        sx,
        sz,
        s[key * 4 + 1]!,
        s[key * 4 + 3]!,
        this.wall,
      );
      chunk.stone.push(
        this.wall[0]!,
        this.wall[1]!,
        this.wall[2]!,
        this.wall[3]!,
      );
      chunk.steep.push(this.wall[4]!);
    }
    if (chunk.tex)
      chunk.uv.push(
        ((sx - chunk.x0) * this.pxPerTile) / chunk.w,
        1 - ((sz - chunk.z0) * this.pxPerTile) / chunk.h,
      );
    else {
      const t = this.src.field.tile(Math.floor(sx), Math.floor(sz));
      this.fallback
        .setHex(FALLBACK[t] ?? 0x555555)
        .multiplyScalar(
          0.92 + hash(Math.floor(sx) * 977 + Math.floor(sz), 3) * 0.16,
        );
      chunk.col.push(this.fallback.r, this.fallback.g, this.fallback.b);
    }
    return k;
  }
}

function newChunks(
  art: TerrainArt | null,
  rows: number,
  cols: number,
  tilesPerChunk: number,
): Chunk[] {
  const chunks: Chunk[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const tex = art?.chunks[r]?.[c] ?? null;
      const img = tex?.image as { width: number; height: number } | undefined;
      chunks.push({
        idx: [],
        pos: [],
        nor: [],
        uv: [],
        col: [],
        stone: [],
        steep: [],
        tex,
        x0: c * tilesPerChunk,
        z0: r * tilesPerChunk,
        w: img?.width ?? 1,
        h: img?.height ?? 1,
      });
    }
  return chunks;
}

function chunkMaterial(
  chunk: Chunk,
  groundMat: <T extends THREE.Material>(m: T) => T,
): THREE.Material {
  const { tex } = chunk;
  if (!tex)
    return groundMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return groundMat(new THREE.MeshLambertMaterial({ map: tex }));
}

function addGroundMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): void {
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  group.add(mesh);
}

function chunkGeometry(chunk: Chunk, walls: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(chunk.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(chunk.nor, 3));
  if (chunk.tex)
    g.setAttribute("uv", new THREE.Float32BufferAttribute(chunk.uv, 2));
  else g.setAttribute("color", new THREE.Float32BufferAttribute(chunk.col, 3));
  if (walls) {
    g.setAttribute("aStone", new THREE.Float32BufferAttribute(chunk.stone, 4));
    g.setAttribute("aSteep", new THREE.Float32BufferAttribute(chunk.steep, 1));
  }
  g.setIndex(chunk.idx);
  return g;
}

/**
 * The far skirt: flat open ground out to SKIRT, a quad along each side, each culled on its own (the
 * shader paints it — the biome's ground fading into the sky — so any chunk's material will do).
 */
function addFarSkirt(
  group: THREE.Group,
  world: World,
  textured: boolean,
  walls: boolean,
  material: THREE.Material,
): void {
  const W = world.width;
  const H = world.height;
  for (const [x0, z0, x1, z1] of [
    [-SKIRT, -SKIRT, W + SKIRT, -NEAR],
    [-SKIRT, H + NEAR, W + SKIRT, H + SKIRT],
    [-SKIRT, -NEAR, -NEAR, H + NEAR],
    [W + NEAR, -NEAR, W + SKIRT, H + NEAR],
  ] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1],
        3,
      ),
    );
    g.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3),
    );
    if (textured)
      g.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(
          [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
          2,
        ),
      );
    else
      g.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(new Array(12).fill(1), 3),
      );
    if (walls) {
      g.setAttribute(
        "aStone",
        new THREE.Float32BufferAttribute(new Float32Array(16), 4),
      );
      g.setAttribute(
        "aSteep",
        new THREE.Float32BufferAttribute(new Float32Array(4), 1),
      );
    }
    g.setIndex([0, 2, 1, 1, 2, 3]);
    addGroundMesh(group, g, material);
  }
}

/** The ground: one mesh per painted chunk (so each culls), the near skirt mirrored in, and the far skirt. */
export function buildGround(group: THREE.Group, src: GroundSources): void {
  const { world, look, art, edge, stone, painted } = src;
  const uniforms: GroundUniforms = {
    ...edge,
    uDetail: { value: new THREE.Vector3(...look.detail) },
    uFarGround: {
      value: look.farSea
        ? new THREE.Color(look.abyss ?? look.deep)
        : openGround(world, painted),
    },
  };
  const walls = stone?.walls ?? null;
  const groundMat = <T extends THREE.Material>(m: T) =>
    fogged(m, {
      key: walls ? "groundRock" : "ground",
      also: (s) => patchGround(s, uniforms, walls),
    });
  const pxPerTile = art?.pxPerTile ?? DEFAULT_PX_PER_TILE;
  const tilesPerChunk = art
    ? art.chunk / pxPerTile
    : Math.max(world.width, world.height);
  const nCols = art ? (art.chunks[0]?.length ?? 1) : 1;
  const nRows = art ? art.chunks.length : 1;

  const grid = new GroundGrid(
    src,
    gridLines(world.width, tilesPerChunk),
    gridLines(world.height, tilesPerChunk),
    pxPerTile,
  );
  const chunks = newChunks(art, nRows, nCols, tilesPerChunk);
  const { xs, zs } = grid;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      // which chunk the cell's (mirrored) source lies in — past the far edges not always the last
      // chunk, which can be narrower than the near skirt (a 108-tile map's is 1⅓ tiles wide): its
      // paint would clamp out there, streaking the skirt
      const mx = (xs[i]! + xs[i + 1]!) / 2;
      const mz = (zs[j]! + zs[j + 1]!) / 2;
      const c = Math.min(
        nCols - 1,
        Math.floor(reflect(mx, world.width) / tilesPerChunk),
      );
      const r = Math.min(
        nRows - 1,
        Math.floor(reflect(mz, world.height) / tilesPerChunk),
      );
      const ci = r * nCols + c;
      const chunk = chunks[ci]!;
      const v00 = grid.vertex(chunk, ci, i, j);
      const v10 = grid.vertex(chunk, ci, i + 1, j);
      const v01 = grid.vertex(chunk, ci, i, j + 1);
      const v11 = grid.vertex(chunk, ci, i + 1, j + 1);
      chunk.idx.push(v00, v01, v10, v10, v01, v11);
    }
  const materials = chunks.map((chunk) => chunkMaterial(chunk, groundMat));
  chunks.forEach((chunk, ci) => {
    if (chunk.idx.length > 0)
      addGroundMesh(group, chunkGeometry(chunk, !!walls), materials[ci]!);
  });
  const far = Math.max(
    0,
    chunks.findIndex((chunk) => chunk.tex),
  );
  addFarSkirt(group, world, !!chunks[far]!.tex, !!walls, materials[far]!);
}
