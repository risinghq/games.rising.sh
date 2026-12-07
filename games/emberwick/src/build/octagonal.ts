import { PI, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, slab } from "../core/geometry/primitives.js";
import { rectPts, walkPoly, walkRect } from "../core/physics.js";
import { addPad, padLevel } from "../core/terrain/pads.js";
import { addCarve } from "../core/terrain/carves.js";
import type { GeomVec2 } from "../props/context.js";
import { WOOD } from "../props/context.js";
import type { GeomOctSpec } from "../core/geometry/building-state.js";
import { Building, planeHere } from "../core/geometry/building-state.js";
import { buildWall } from "./walls/wall.js";
import { railing, stairs } from "./stairs-fixtures.js";
import { OUT } from "../core/geometry/batches.js";

export function buildOct(s: GeomOctSpec) {
  const Rr = s.R,
    t = s.t ?? 0.35,
    L = s.levels,
    nF = L.length,
    L0 = L[0]!;
  if (s.y === undefined) s.y = padLevel(s.x, s.z, 0, Rr * 0.8, Rr * 0.8);
  addPad({ x: s.x, z: s.z, m: Rr + 1.6, f: 5, y: s.y });
  const b = new Building(s);
  const ap = Rr * Math.cos(PI / 8),
    side = 2 * Rr * Math.sin(PI / 8);
  const oct = (r: number): GeomVec2[] => {
    const out: GeomVec2[] = [];
    for (let k = 0; k < 8; k++) {
      const a = PI / 8 + (k * PI) / 4;
      out.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    return out;
  };
  const innerR = (ap - t) / Math.cos(PI / 8);
  b.footprint = oct(Rr).map((p) => b.local(p[0], p[1]));
  b.zone = oct(innerR - 0.08).map((p) => b.local(p[0], p[1]));
  b.zoneOut = oct(innerR + 0.25).map((p) => b.local(p[0], p[1]));
  for (let f = 0; f < nF; f++) {
    const y0 = f === 0 ? 0 : L[f]!,
      y1 = f + 1 < nF ? L[f + 1]! : s.wallTop;
    const floorWalls: (typeof b.walls)[number] = {};
    b.walls[f] = floorWalls;
    for (let k = 0; k < 8; k++) {
      b.frame();
      B.push(
        Math.sin((k * PI) / 4) * (ap - t / 2),
        0,
        Math.cos((k * PI) / 4) * (ap - t / 2),
        (k * PI) / 4,
      );
      const g = b.group(`w${f}_${k}`, {
        kind: "wall",
        floor: f,
        plane: planeHere(side / 2),
        side: k,
        ghost: 0.12,
      });
      floorWalls[k] = g;
      const ops = ((s.open && s.open[k]) || [])
        .filter((e) => e[0] === f)
        .map((e) => ({ ...e[1], b: L[f]! + (e[1].b ?? 0) - y0 }));
      buildWall(side + t * 0.45, y0, y1, t, ops, s.style, g, {
        ground: f === 0,
        floorY: L[f]! - y0,
        noBraces: true,
      });
      B.pop();
      // corner quoin
      const a = PI / 8 + (k * PI) / 4;
      b.frame();
      B.to(g.batch);
      box(
        Math.sin(a) * (Rr - 0.12),
        y0,
        Math.cos(a) * (Rr - 0.12),
        0.42,
        y1 - y0,
        0.42,
        s.quoin ?? shade(s.style.ext, 1.15),
        PAT.STONE,
        { ry: a },
      );
    }
  }
  b.frame();
  B.to(b.base.batch);
  if (s.cellar) {
    const [hx0, hz0, hx1, hz1] = s.cellar.hole,
      hole: GeomVec2[] = [
        [hx0, hz0],
        [hx1, hz0],
        [hx1, hz1],
        [hx0, hz1],
      ];
    slab(
      oct(Rr + 0.1),
      [oct(innerR - 0.05)],
      -0.6,
      0.6 + L0 - 0.06,
      s.found ?? 0x7d776c,
      PAT.STONE,
    );
    slab(
      oct(innerR + 0.02),
      [hole],
      L0 - 0.3,
      0.3,
      s.floorC ?? 0x8a8478,
      s.floorPat ?? PAT.STONE,
    );
    walkPoly(oct(innerR + 0.02), L0, [hole]);
    addCarve(hole.map((p) => b.local(p[0], p[1])));
    B.to(b.furnGroup(0).batch);
    B.occ = 0;
    for (const r of s.cellar.rails || []) railing(r[0], r[1], r[2], r[3], L0);
    B.occ = 1;
    B.to(b.base.batch);
  } else {
    cyl(
      0,
      -0.6,
      0,
      Rr + 0.1,
      Rr + 0.15,
      0.6 + L0 - 0.06,
      8,
      s.found ?? 0x7d776c,
      PAT.STONE,
      { r0: PI / 8 },
    );
    slab(
      oct(innerR + 0.02),
      null,
      L0 - 0.08,
      0.08,
      s.floorC ?? 0x8a8478,
      s.floorPat ?? PAT.STONE,
    );
    walkPoly(oct(innerR + 0.02), L0);
  }
  for (const e of (s.open && s.open[0]) || [])
    if (e[0] === 0 && e[1].type === "door") {
      b.frame();
      B.push(0, 0, ap - t / 2, 0);
      B.to(b.base.batch);
      walkRect(e[1].x, 0.1, e[1].w + 0.1, t + 0.25, L0);
      box(
        e[1].x,
        0,
        t / 2 + 0.3,
        e[1].w + 0.5,
        L0 * 0.5,
        0.55,
        0x9a948a,
        PAT.STONE,
      );
      walkRect(e[1].x, t / 2 + 0.3, e[1].w + 0.5, 0.55, L0 * 0.5);
      B.pop();
    }
  for (let f = 1; f < nF; f++) {
    b.frame();
    const g = b.slabGroup(f);
    B.to(g.batch);
    B.occ = 0;
    const holes = (s.stairs || [])
      .filter((st) => st.from === f - 1)
      .map((st) =>
        rectPts(
          st.hx ?? st.x,
          st.hz ?? st.z,
          st.hw ?? st.w + 0.3,
          st.hl ?? st.len,
        ),
      );
    slab(
      oct(innerR + 0.02),
      holes,
      L[f]! - 0.24,
      0.24,
      s.floorUpC ?? WOOD.mid,
      PAT.PLANK,
    );
    walkPoly(oct(innerR + 0.02), L[f]!, holes);
    B.occ = 1;
  }
  for (const st of s.stairs || []) {
    b.frame();
    B.to(b.furnGroup(st.from).batch);
    B.occ = 0;
    stairs(st.x, st.z, st.ry, st.w, st.len, L[st.from]!, L[st.from + 1]!, {
      open: st.open ?? "R",
      c: st.c,
    });
    if (st.rails) {
      B.to(b.furnGroup(st.from + 1).batch);
      for (const r of st.rails)
        railing(r[0], r[1], r[2], r[3], L[st.from + 1]!);
    }
    B.occ = 1;
  }
  b.frame();
  B.to(b.roof.batch);
  const r = s.roof;
  cyl(
    0,
    s.wallTop - 0.1,
    0,
    Rr + 0.15,
    Rr + 0.2,
    0.35,
    8,
    shade(s.style.ext, 0.9),
    PAT.STONE,
    { r0: PI / 8 },
  );
  cyl(0, s.wallTop + 0.2, 0, 0.0, Rr + r.oh, r.h, 8, r.c, r.pat, {
    r0: PI / 8,
    uv: 3,
  });
  if (s.roofExtra) s.roofExtra(b);
  if (s.furnish)
    for (let f = 0; f < nF; f++)
      b.furnish(f, (bb: Building, ff: number) => s.furnish?.(bb, ff));
  if (s.exterior) {
    b.frame();
    B.to(OUT);
    B.ground = 0;
    s.exterior(b);
    B.ground = -1;
  }
  return b;
}
