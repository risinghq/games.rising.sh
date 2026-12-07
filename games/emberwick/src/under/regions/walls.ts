// ---- regions: walling a region's edges ---------------------------------------------------------------------------------------------
import type { CoreVec3 } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B, UD0 } from "../../core/geometry/builder.js";
import { quad } from "../../core/geometry/primitives.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import type { RegionUnderRegion } from "../state.js";
import { UGR, ugBatch } from "../state.js";
import { ugFloorAt } from "./shapes.js";
import { ugInside } from "./lookup.js";
import { UG_WALL_FOOT, UG_WALL_MIN_HEIGHT, ugWall } from "./wall-prism.js";

const UG_WALL_SAMPLE_STEP = 0.05,
  UG_WALL_PROBE_DEPTH = 0.07,
  UG_MIN_WALL_RUN = 0.05,
  UG_CORNER_REACH = 0.08,
  UG_REFLEX_TURN = 0.01;

// One polygon edge: its unit direction, its inward normal and the runs [from, to] (distances
// along the edge) that need a wall because no other region covers them.
interface UgEdgeRuns {
  segs: [number, number][];
  L: number;
  nix: number;
  niz: number;
  ux: number;
  uz: number;
}

// Walks along the edge in small steps and groups the steps that face open rock into runs.
function ugWallRuns(
  r: RegionUnderRegion,
  a: RegionPoint,
  b: RegionPoint,
  edge: number,
): UgEdgeRuns {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / L,
    uz = (b[1] - a[1]) / L,
    nix = -uz,
    niz = ux;
  const segs: [number, number][] = [];
  if (!r.open.includes(edge)) {
    const steps = Math.max(1, Math.round(L / UG_WALL_SAMPLE_STEP));
    let runStart = -1;
    for (let k = 0; k <= steps; k++) {
      let wall = false;
      if (k < steps) {
        const t = ((k + 0.5) * L) / steps,
          x = a[0] + ux * t,
          z = a[1] + uz * t;
        wall = !ugInside(
          x - nix * UG_WALL_PROBE_DEPTH,
          z - niz * UG_WALL_PROBE_DEPTH,
          ugFloorAt(r, x, z),
          r,
        );
      }
      if (wall && runStart < 0) runStart = (k * L) / steps;
      if (!wall && runStart >= 0) {
        segs.push([runStart, (k * L) / steps]);
        runStart = -1;
      }
    }
  }
  return { segs, L, nix, niz, ux, uz };
}

// Fills the outside corner where two walled edges meet at a convex vertex.
function ugFillCorner(
  r: RegionUnderRegion,
  vertex: RegionPoint,
  p: UgEdgeRuns,
  q: UgEdgeRuns,
) {
  const T = r.T ?? r.style.T,
    y = ugFloorAt(r, vertex[0], vertex[1]),
    top = Math.max(Math.min(y + r.h, r.ceil), y + UG_WALL_MIN_HEIGHT);
  const a: RegionPoint = [vertex[0] - p.nix * T, vertex[1] - p.niz * T],
    bq: RegionPoint = [
      vertex[0] - p.nix * T - q.nix * T,
      vertex[1] - p.niz * T - q.niz * T,
    ];
  let bx = p.nix + q.nix,
    bz = p.niz + q.niz;
  const bl = Math.hypot(bx, bz) || 1;
  bx /= bl;
  bz /= bl;
  B.ud = { fy: y, ax: 0, az: 0, nx: bx, nz: bz, k: 1 };
  const st = r.style,
    corners: RegionPoint[] = [
      vertex,
      a,
      bq,
      [vertex[0] - q.nix * T, vertex[1] - q.niz * T],
    ],
    bot = y - UG_WALL_FOOT;
  const topPts = corners.map((c): CoreVec3 => [c[0], top, c[1]]),
    botPts = corners.map((c): CoreVec3 => [c[0], bot, c[1]]);
  quad(topPts[0]!, topPts[3]!, topPts[2]!, topPts[1]!, st.top, PAT.NOISE, {
    occ: 0,
  });
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    quad(botPts[next]!, botPts[k]!, topPts[k]!, topPts[next]!, st.out, st.pat, {
      occ: 0,
      uv: 0,
    });
  }
  B.ud = UD0;
}

function ugWallRegion(r: RegionUnderRegion) {
  B.reset();
  B.to(ugBatch(r.batch || r.zone || "cave"));
  B.occ = 0;
  const n = r.pts.length,
    edges: UgEdgeRuns[] = [];
  for (let i = 0; i < n; i++) {
    const a = r.pts[i]!,
      b = r.pts[(i + 1) % n]!;
    const edge = ugWallRuns(r, a, b, i);
    edges.push(edge);
    for (const [from, to] of edge.segs) {
      if (to - from <= UG_MIN_WALL_RUN) continue;
      const start: RegionPoint = [a[0] + edge.ux * from, a[1] + edge.uz * from],
        end: RegionPoint = [a[0] + edge.ux * to, a[1] + edge.uz * to];
      ugWall(r, start, end, edge.nix, edge.niz);
    }
  }
  for (let i = 0; i < n; i++) {
    const p = edges[(i + n - 1) % n]!,
      q = edges[i]!;
    const lastRun = p.segs.at(-1),
      firstRun = q.segs[0];
    if (!lastRun || !firstRun) continue;
    const reachesEnd = Math.abs(lastRun[1] - p.L) <= UG_CORNER_REACH,
      reachesStart = firstRun[0] <= UG_CORNER_REACH;
    if (!reachesEnd || !reachesStart) continue;
    const isReflex = p.ux * q.uz - p.uz * q.ux <= UG_REFLEX_TURN; // walls already overlap
    if (isReflex) continue;
    ugFillCorner(r, r.pts[i]!, p, q);
  }
}

export function ugBuildWalls() {
  for (const r of UGR) {
    if (r.wall) ugWallRegion(r);
  }
}
