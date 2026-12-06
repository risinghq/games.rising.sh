// ---- walls dressed as they are raised: timber props in tunnels, lumpy rock in the cave ---------
import { TAU, lerp, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B, UD0 } from "../../core/geometry/builder.js";
import { sph } from "../../core/geometry/primitives.js";
import { pip } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { inCarve } from "../../core/terrain/carves.js";
import { BUILDINGS } from "../../core/geometry/building-state.js";
import { inMouth } from "../../world/ground.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import type { RegionUnderRegion } from "../state.js";
import { UGP, UGR } from "../state.js";
import { ugFloorAt } from "../regions/shapes.js";
import { timberFrame } from "../props/structures.js";

const TUNNEL_FRAME_MAX_HEIGHT = 2.5;
const TUNNEL_FRAME_SPACING = 3.2;

const ROCK_SPACING = 1.1;
const ROCK_COLOR = 0x857d72;
const ROCK_COLOR_VARIANCE = 0.12;
const ROCK_OFFSET_FROM_WALL = { min: 0.05, max: 0.3 };
const ROCK_ALONG_WALL = { min: 0.2, max: 0.8 };
const ROCK_SIZE = { min: 0.55, max: 1.1 };
const ROCK_HEIGHT_FRACTION = { min: 0.5, max: 1.0 };
const ROCK_SINK_INTO_WALL = 0.45;
const ROCK_DROP = 0.2;
const ROCK_HEIGHT_SQUASH = 0.62;
const ROCK_JITTER = 0.3;

export function tunnelDress(
  r: RegionUnderRegion,
  a: RegionPoint,
  b: RegionPoint,
  nix: number,
  niz: number,
  ya: number,
  yb: number,
) {
  if (r.stairs) return;
  timberFrame(
    a,
    b,
    nix,
    niz,
    ya,
    yb,
    Math.min(r.h, TUNNEL_FRAME_MAX_HEIGHT),
    TUNNEL_FRAME_SPACING,
  );
}

// Lumpy rock against the wall so the cave never reads as a box.
// The random draws are in a fixed order: the same seed must give the same cave.
export function caveDress(
  r: RegionUnderRegion,
  a: RegionPoint,
  b: RegionPoint,
  nix: number,
  niz: number,
  ya: number,
  yb: number,
) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.max(1, Math.round(length / ROCK_SPACING));
  for (let i = 0; i < count; i++) {
    const t = (i + rnd(ROCK_ALONG_WALL.min, ROCK_ALONG_WALL.max)) / count;
    const x =
      lerp(a[0], b[0], t) +
      nix * rnd(ROCK_OFFSET_FROM_WALL.min, ROCK_OFFSET_FROM_WALL.max);
    const z =
      lerp(a[1], b[1], t) +
      niz * rnd(ROCK_OFFSET_FROM_WALL.min, ROCK_OFFSET_FROM_WALL.max);
    const y = lerp(ya, yb, t);
    const size = rnd(ROCK_SIZE.min, ROCK_SIZE.max);
    const height =
      rnd(ROCK_HEIGHT_FRACTION.min, ROCK_HEIGHT_FRACTION.max) * r.h;
    B.ud = { fy: y, ax: 0, az: 0, nx: nix, nz: niz, k: 1 };
    sph(
      x - nix * size * ROCK_SINK_INTO_WALL,
      y - ROCK_DROP,
      z - niz * size * ROCK_SINK_INTO_WALL,
      size,
      vary(ROCK_COLOR, ROCK_COLOR_VARIANCE),
      PAT.ROCK,
      {
        det: 1,
        jit: ROCK_JITTER,
        sy: (height / size) * ROCK_HEIGHT_SQUASH,
        ry: rnd(0, TAU),
        occ: 0,
      },
    );
    B.ud = UD0;
  }
}

// ---- does any underground wall poke out of the hillside? (logged for testing) ----

const HILLSIDE_COVER_MARGIN = 0.15;
const DEPTH_REPORT_LIMIT = 12;

function isInsideBuilding(x: number, z: number): boolean {
  for (const b of BUILDINGS)
    if (b.footprint && pip(b.footprint, x, z)) return true;
  return false;
}

export function ugCheckDepth() {
  const bad: string[] = [];
  for (const r of UGR) {
    if (!r.wall || r.zone === null) continue;
    for (const p of r.pts) {
      const top = Math.min(ugFloorAt(r, p[0], p[1]) + r.h, r.ceil);
      const ground = terrainH(p[0], p[1]);
      const pokesOut = top > ground - HILLSIDE_COVER_MARGIN;
      if (
        !pokesOut ||
        inCarve(p[0], p[1], undefined, true) ||
        inMouth(p[0], p[1]) ||
        isInsideBuilding(p[0], p[1])
      )
        continue;
      bad.push(
        `${r.zone}@${p[0].toFixed(1)},${p[1].toFixed(1)} top ${top.toFixed(2)} ground ${ground.toFixed(2)}`,
      );
    }
  }
  if (bad.length)
    console.warn(
      "underground pokes out:",
      bad.slice(0, DEPTH_REPORT_LIMIT).join(" | "),
    );
  UGP.depthIssues = bad.length;
}
