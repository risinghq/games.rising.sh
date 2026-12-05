import * as THREE from "three";
import { Terrain, type World } from "../../../sim/types";
import type { RockUniforms } from "./glsl";
import { ROCK_LOD_BIAS, ROCK_TINT_LUM, type StoneLook } from "./look";
import { textureMean, type PaintedColors } from "./tex";

/**
 * The biome's rock material on the cliff walls and the crags, and the walls' colour per rock tile (linear
 * rgb, W×H): the painted rock there.
 */
export interface Stone {
  walls: RockUniforms;
  crags: RockUniforms;
  tints: Float32Array;
}

/**
 * The rock material's uniforms: laid on as detail around its own average (read back once), and the
 * walls' colour per rock tile, the painted rock's, so the walls and crags are the same stone as the
 * painted tops. Null if the texture can't be read back.
 */
export function stoneOf(
  world: World,
  look: StoneLook,
  tex: THREE.Texture,
  painted: PaintedColors | null,
): Stone | null {
  const mean = textureMean(tex);
  if (!mean) return null;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // (sampled at an explicit mip level, which anisotropic filtering wouldn't touch anyway)
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  const norm = new THREE.Color(
    1 / Math.max(1e-4, mean.r),
    1 / Math.max(1e-4, mean.g),
    1 / Math.max(1e-4, mean.b),
  );
  const size = Math.log2((tex.image as { width: number }).width);
  const uniforms = (tiles: number, bias: number): RockUniforms => ({
    uRock: { value: tex },
    uRockNorm: { value: norm },
    uRockK: {
      value: new THREE.Vector4(
        1 / tiles,
        look.contrast,
        look.foot,
        size + bias,
      ),
    },
  });
  return {
    walls: uniforms(look.wall, ROCK_LOD_BIAS.wall),
    crags: uniforms(look.crag, ROCK_LOD_BIAS.crag),
    tints: rockTints(world, look, painted, mean),
  };
}

/**
 * The cliff walls' colour on each rock tile (linear rgb, W×H, lifted): the painted rock there (its
 * lichen, its snow), its brightness pulled part way to the map's average, since the paint's own
 * hillshade darkens or lights a tile on an outcrop's flank; without paint, the texture's average.
 */
function rockTints(
  world: World,
  look: StoneLook,
  painted: PaintedColors | null,
  mean: THREE.Color,
): Float32Array {
  const out = new Float32Array(world.width * world.height * 3);
  const c = new THREE.Color();
  const sum = new THREE.Color(0, 0, 0);
  const rock: number[] = [];
  for (let i = 0; i < world.terrain.length; i++) {
    if (world.terrain[i] !== Terrain.Rock) continue;
    const tx = i % world.width;
    const ty = Math.floor(i / world.width);
    // (the tile's four texels of the coarse read-back)
    let r = 0;
    let g = 0;
    let b = 0;
    let ok = !!painted;
    for (let k = 0; k < 4 && ok; k++) {
      ok = !!painted?.at(
        tx + 0.25 + (k & 1) * 0.5,
        ty + 0.25 + (k >> 1) * 0.5,
        c,
        0,
      );
      r += c.r / 4;
      g += c.g / 4;
      b += c.b / 4;
    }
    if (!ok) [r, g, b] = [mean.r, mean.g, mean.b];
    out[i * 3] = r;
    out[i * 3 + 1] = g;
    out[i * 3 + 2] = b;
    sum.r += r;
    sum.g += g;
    sum.b += b;
    rock.push(i);
  }
  if (!rock.length) return out;
  const lum = (r: number, g: number, b: number) =>
    r * 0.3 + g * 0.59 + b * 0.11;
  const avg = lum(sum.r, sum.g, sum.b) / rock.length;
  for (const i of rock) {
    const k = i * 3;
    const l = Math.max(1e-4, lum(out[k]!, out[k + 1]!, out[k + 2]!));
    const f = look.lift * Math.pow(avg / l, 1 - ROCK_TINT_LUM);
    for (let j = k; j < k + 3; j++) out[j] = out[j]! * f;
  }
  return out;
}

/**
 * The cliff walls' per-vertex inputs at map point (x, z) with normal (nx, ·, nz), into `out`:
 * - 0–2: the painted rock's colour there (else the nearest rock's, so it holds up to the rock's edge);
 * - 3: the rock share of the tiles the point lies on: 1 inside a rock tile, 1/2 on its straight edge, 0
 *   inside any other (on the 1/3-tile lattice the walls stop at the rock's edge, so the slope's foot and
 *   the pockets and notches in an outcrop keep their paint);
 * - 4: 1 if the land here is steep enough that a wall could start (its normal more than 0.3 from
 *   upright), else 0: a triangle with none of them, like a flat rock top, skips the walls for nothing.
 */
export function wallInputs(
  world: World,
  tints: Float32Array,
  x: number,
  z: number,
  nx: number,
  nz: number,
  out: Float32Array,
): void {
  const e = 1e-3;
  let n = 0;
  let m = 0;
  let c = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  const add = (tx: number, tz: number, share: boolean) => {
    const i =
      Math.min(world.height - 1, Math.max(0, tz)) * world.width +
      Math.min(world.width - 1, Math.max(0, tx));
    if (share) n++;
    if (world.terrain[i] !== Terrain.Rock) return;
    if (share) m++;
    c++;
    r += tints[i * 3]!;
    g += tints[i * 3 + 1]!;
    b += tints[i * 3 + 2]!;
  };
  const x0 = Math.floor(x - e);
  const x1 = Math.floor(x + e);
  const z0 = Math.floor(z - e);
  const z1 = Math.floor(z + e);
  for (let tz = z0; tz <= z1; tz++)
    for (let tx = x0; tx <= x1; tx++) add(tx, tz, true);
  if (m === 0)
    for (let tz = z0 - 1; tz <= z1 + 1; tz++)
      for (let tx = x0 - 1; tx <= x1 + 1; tx++) add(tx, tz, false);
  out.fill(0);
  if (!c) return;
  out[0] = r / c;
  out[1] = g / c;
  out[2] = b / c;
  out[3] = m / n;
  out[4] = Math.hypot(nx, nz) > 0.3 ? 1 : 0;
}
