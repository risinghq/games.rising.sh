import { R, TAU, fbm2, rnd } from "../core/shared.js";
import { MOUTH } from "../core/terrain/layout.js";
import { riverDist } from "../core/terrain/natural-height.js";
import { mountainH } from "../core/terrain/height-cache.js";
import { BUILDINGS } from "../core/geometry/building-state.js";
import { pathInfo, slopeAt } from "../world/ground.js";
import { bush, rock, tree } from "../world/trees-and-props.js";
import { grassBlocked } from "../world/grass-rules.js";
import type { RegionPoint } from "../vegetation/vegetation-types.js";

export function scatterVegetation() {
  const trees: RegionPoint[] = [];
  const ok = (x: number, z: number, r: number) => {
    if (grassBlocked(x, z)) return false;
    for (const b of BUILDINGS) {
      const c = b.localY(0, 0, 0);
      if (
        Math.hypot(x - c.x, z - c.z) <
        (b.s.R !== undefined ? b.s.R + 4 : Math.hypot(b.s.w, b.s.d) / 2 + 3)
      )
        return false;
    }
    if (riverDist(x, z) < 7.5) return false;
    if (mountainH(x, z) > 0.6 || slopeAt(x, z) > 0.5) return false;
    if (Math.hypot(x - MOUTH.x, z - MOUTH.z - 3) < 8) return false;
    if (Math.hypot(x - 68, z - 13.5) < 7) return false;
    if (pathInfo(x, z) > 0.02) return false;
    for (const t of trees)
      if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < r * r) return false;
    return true;
  };
  // hand-placed village trees (autumn showpieces)
  const hand: [number, number, string, number][] = [
    [11.5, -14.5, "oak", 1.55],
    [-12, -10, "maple", 1.1],
    [9.6, 14.6, "maple", 1.0],
    [-10, 9.5, "birch", 1.0],
    [-25.5, 11, "oak", 1.1],
    [-34, 6, "maple", 1.1],
    [-14, -27, "birch", 1.0],
    [15, -27, "maple", 1.15],
    [38, -14, "oak", 1.2],
    [30, 13, "birch", 0.95],
    [-27, -13, "oak", 1.0],
    [5, 26, "oak", 1.25],
    [-4, 31, "maple", 1.0],
    [22, 30, "apple", 1.0],
    [25.5, 31, "apple", 0.95],
    [-38, -18, "pine", 1.1],
    [-42, 20, "maple", 1.0],
    [40, -24, "oak", 1.0],
    [34, -43, "birch", 0.9],
    [12, -38, "pine", 1.0],
    [-3, -34, "oak", 1.3],
    [-46, -4, "pine", 1.15],
  ];
  for (const [x, z, t, s] of hand) {
    trees.push([x, z]);
    tree(x, z, t, s);
  }
  for (let i = 0; i < 2600 && trees.length < 330; i++) {
    const a = rnd(0, TAU),
      r = 18 + Math.sqrt(R()) * 67;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const inner = r < 50;
    if (inner && R() < 0.8) continue;
    if (!ok(x, z, inner ? 7 : 3.6)) continue;
    trees.push([x, z]);
    const n = fbm2(x * 0.02 + 5, z * 0.02);
    const t =
      z < -45 || n > 0.62
        ? R() < 0.75
          ? "pine"
          : "oak"
        : R() < 0.42
          ? "maple"
          : R() < 0.2
            ? "birch"
            : "oak";
    tree(x, z, t, rnd(0.85, 1.3));
  }
  for (let i = 0; i < 160; i++) {
    const a = rnd(0, TAU),
      r = rnd(12, 82),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (!ok(x, z, 1.5)) continue;
    if (R() < 0.6) bush(x, z, rnd(0.7, 1.2));
    else rock(x, z, rnd(0.4, 1.3));
  }
}
