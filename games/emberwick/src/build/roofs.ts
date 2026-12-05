import { DEG, PI, shade } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, gable, quad, tris } from "../core/geometry/primitives.js";
import type { GeomColor, GeomVec3 } from "../props/context.js";
import { WOOD } from "../props/context.js";
import type { GeomGableOptions } from "../core/geometry/building_state.js";

export function gableRoof(
  W: number,
  D: number,
  y: number,
  pitch: number,
  oh: number,
  c: GeomColor,
  pat: number,
  o: GeomGableOptions = {},
) {
  const t = o.thick ?? 0.16,
    ang = pitch * DEG;
  const half = D / 2 + oh,
    rise = (D / 2) * Math.tan(ang),
    ridgeY = y + rise,
    sl = half / Math.cos(ang);
  for (const s of [1, -1]) {
    B.push(0, ridgeY + 0.02, 0, s > 0 ? 0 : PI, ang);
    box(0, -t, sl / 2, W + 2 * oh, t, sl, c, pat, { uv: 3 });
    box(
      0,
      -t - 0.06,
      sl - 0.06,
      W + 2 * oh,
      0.08,
      0.12,
      shade(o.fascia ?? WOOD.dark, 1),
      PAT.PLANK,
    );
    B.pop();
  }
  if (o.ridge !== false) {
    cyl(
      W / 2 + oh,
      ridgeY - 0.02,
      0,
      0.11,
      0.11,
      W + 2 * oh,
      6,
      shade(c, 0.75),
      pat === PAT.THATCH ? PAT.THATCH : PAT.NOISE,
      { rz: PI / 2 },
    );
  }
  if (o.gables !== false) {
    const gc = o.gableColor ?? 0xe6d8b8,
      gp = o.gablePat ?? PAT.PLASTER,
      gt = o.gableT ?? 0.3;
    for (const s of [-1, 1]) {
      gable(s * (W / 2 - gt / 2), y, 0, D, rise, gt, gc, gp);
      if (o.timber) {
        B.push(s * (W / 2 + 0.03), y, 0, s > 0 ? PI / 2 : -PI / 2);
        box(0, 0, 0, 0.13, rise * 0.92, 0.05, o.timber, PAT.PLANK);
        box(0, rise * 0.42, 0, D * 0.55, 0.12, 0.05, o.timber, PAT.PLANK);
        for (const k of [-1, 1])
          box(
            k * D * 0.17,
            0.05,
            0,
            0.1,
            rise * 0.4,
            0.05,
            o.timber,
            PAT.PLANK,
            { rz: k * 0.6 },
          );
        B.pop();
      }
      if (o.gableWindow) {
        B.push(s * (W / 2 + 0.02), y + rise * 0.3, 0, s > 0 ? PI / 2 : -PI / 2);
        box(0, 0, 0.02, 0.62, 0.78, 0.06, WOOD.dark, PAT.PLANK);
        box(0, 0.06, 0.05, 0.48, 0.64, 0.02, 0xb9d3dc, PAT.LEAD, {
          to: B.tgt,
          uv: 1,
          em: -1.1,
        });
        B.pop();
      }
    }
  }
}
export function hipRoof(
  W: number,
  D: number,
  y: number,
  pitch: number,
  oh: number,
  c: GeomColor,
  pat: number,
) {
  const hw = W / 2 + oh,
    hd = D / 2 + oh,
    tn = Math.tan(pitch * DEG);
  const yE = y - oh * tn,
    rise = Math.min(hw, hd) * tn,
    yR = yE + rise,
    th = 0.16;
  let A: GeomVec3,
    Bv: GeomVec3,
    C: GeomVec3,
    Dv: GeomVec3,
    R1: GeomVec3,
    R2: GeomVec3;
  if (W >= D) {
    const rx = hw - hd;
    A = [-hw, yE, hd];
    Bv = [hw, yE, hd];
    C = [hw, yE, -hd];
    Dv = [-hw, yE, -hd];
    R1 = [-rx, yR, 0];
    R2 = [rx, yR, 0];
    quad(A, Bv, R2, R1, c, pat, { uv: 3 });
    quad(C, Dv, R1, R2, c, pat, { uv: 3 });
    tris([...Bv, ...C, ...R2], c, pat, { uv: 3 });
    tris([...Dv, ...A, ...R1], c, pat, { uv: 3 });
  } else {
    const rz = hd - hw;
    A = [-hw, yE, hd];
    Bv = [hw, yE, hd];
    C = [hw, yE, -hd];
    Dv = [-hw, yE, -hd];
    R1 = [0, yR, rz];
    R2 = [0, yR, -rz];
    tris([...A, ...Bv, ...R1], c, pat, { uv: 3 });
    tris([...C, ...Dv, ...R2], c, pat, { uv: 3 });
    quad(Bv, C, R2, R1, c, pat, { uv: 3 });
    quad(Dv, A, R1, R2, c, pat, { uv: 3 });
  }
  const yb = yE - th,
    f = WOOD.dark;
  quad([-hw, yb, hd], [hw, yb, hd], [hw, yE, hd], [-hw, yE, hd], f, PAT.PLANK);
  quad(
    [hw, yb, -hd],
    [-hw, yb, -hd],
    [-hw, yE, -hd],
    [hw, yE, -hd],
    f,
    PAT.PLANK,
  );
  quad([hw, yb, hd], [hw, yb, -hd], [hw, yE, -hd], [hw, yE, hd], f, PAT.PLANK);
  quad(
    [-hw, yb, -hd],
    [-hw, yb, hd],
    [-hw, yE, hd],
    [-hw, yE, -hd],
    f,
    PAT.PLANK,
  );
  quad([-hw, yb, hd], [-hw, yb, -hd], [hw, yb, -hd], [hw, yb, hd], f, 0);
  box(
    0,
    yR - 0.05,
    0,
    W >= D ? (hw - hd) * 2 + 0.2 : 0.2,
    0.12,
    W >= D ? 0.2 : (hd - hw) * 2 + 0.2,
    shade(c, 0.75),
    PAT.NOISE,
  );
}

// ---- generic rectangular building --------------------------------------
// spec.open: { S: [[floor, opening], ...], N, E, W }  opening.x is building-local (x for S/N, z for E/W)
