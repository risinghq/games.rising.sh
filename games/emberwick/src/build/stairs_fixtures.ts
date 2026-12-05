import { rnd, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl } from "../core/geometry/primitives.js";
import { colBox, walkRamp } from "../core/physics.js";
import type { GeomColor } from "../props/context.js";
import { SMOKES, WOOD } from "../props/context.js";
import type { GeomStair } from "../core/geometry/building_state.js";

export function stairs(
  x: number,
  z: number,
  ry: number,
  w: number,
  len: number,
  y0: number,
  y1: number,
  o: { open?: GeomStair["open"]; c?: GeomColor } = {},
) {
  B.push(x, 0, z, ry);
  const rise = y1 - y0,
    n = Math.max(4, Math.round(rise / 0.2)),
    run = len / n,
    dy = rise / n;
  const c = o.c ?? WOOD.mid;
  for (let i = 0; i < n; i++) {
    const zz = -len / 2 + (i + 0.5) * run;
    box(0, y0 + i * dy + dy - 0.06, zz, w, 0.06, run + 0.03, c, PAT.PLANK);
    box(
      0,
      y0 + i * dy,
      zz - run / 2 + 0.015,
      w - 0.06,
      dy,
      0.03,
      shade(c, 0.75),
      PAT.PLANK,
    );
  }
  const sl = Math.hypot(len, rise),
    ang = Math.atan2(rise, len);
  for (const s of [-1, 1]) {
    B.push(s * (w / 2 + 0.04), (y0 + y1) / 2 - 0.12, 0, 0, -ang);
    box(0, -0.15, 0, 0.08, 0.3, sl, shade(c, 0.7), PAT.PLANK);
    B.pop();
  }
  walkRamp(0, 0, w + 0.05, len, y0, y1, 0);
  const sides = o.open ?? "R";
  for (const s of [-1, 1]) {
    const open =
      sides === "both" || (sides === "R" && s > 0) || (sides === "L" && s < 0);
    if (!open) continue;
    const px = s * (w / 2 + 0.06);
    const np = Math.max(2, Math.round(len / 0.9));
    for (let k = 0; k <= np; k++) {
      const zz = -len / 2 + 0.1 + (k * (len - 0.2)) / np,
        yy = y0 + ((zz + len / 2) / len) * rise;
      box(px, yy, zz, 0.06, 0.95, 0.06, shade(c, 0.8));
    }
    B.push(px, (y0 + y1) / 2 + 0.95, 0, 0, -ang);
    box(0, -0.03, 0, 0.08, 0.06, sl, c, PAT.PLANK);
    B.pop();
    colBox(px, 0, 0.12, len, y0 - 0.5, y1 + 1.2);
  }
  B.pop();
}

// railing along a frame segment at floor height y (frame-relative)
export function railing(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  c: GeomColor = WOOD.mid,
  collide = true,
) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    a = Math.atan2(-(z1 - z0), x1 - x0);
  B.push((x0 + x1) / 2, y, (z0 + z1) / 2, a);
  box(0, 0.9, 0, L + 0.06, 0.07, 0.08, c, PAT.PLANK);
  box(0, 0.06, 0, L, 0.05, 0.06, shade(c, 0.8));
  const n = Math.max(1, Math.round(L / 0.16));
  for (let k = 0; k <= n; k++)
    box(
      -L / 2 + (k * L) / n,
      0.06,
      0,
      k === 0 || k === n ? 0.08 : 0.035,
      0.85,
      k === 0 || k === n ? 0.08 : 0.035,
      shade(c, 0.85),
    );
  if (collide) colBox(0, 0, L + 0.1, 0.16, -0.2, 1.2);
  B.pop();
}

export function chimney(
  x: number,
  z: number,
  y0: number,
  top: number,
  w = 0.9,
  d = 0.9,
  c: GeomColor = 0x8a8278,
  pat: number = PAT.STONE,
) {
  box(x, y0, z, w, top - y0, d, c, pat, { ao: 0.1 });
  box(x, top, z, w + 0.14, 0.12, d + 0.14, shade(c, 0.85), pat);
  cyl(x - w * 0.15, top + 0.12, z, 0.12, 0.13, 0.35, 6, 0x9a6a4a, 0);
  cyl(x + w * 0.18, top + 0.12, z + 0.05, 0.1, 0.11, 0.28, 6, 0x9a6a4a, 0);
  SMOKES.push({
    p: B.wp(x - w * 0.15, top + 0.5, z),
    rate: 2.2,
    acc: rnd(0, 1),
  });
}
