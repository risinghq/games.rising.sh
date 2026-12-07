import { TAU, col, rnd } from "../core/shared.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";

type Vert = [number, number, number, number];

export function grassGeometry(
  h = 0.5,
  blades = 6,
  dark = 0x3f6a2a,
  tip = 0x9cbf55,
) {
  const b = new Batch();
  B.reset();
  B.to(b);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * TAU + rnd(-0.3, 0.3),
      r = rnd(0.02, 0.12),
      hh = h * rnd(0.6, 1.1),
      w = 0.035;
    const bx = Math.cos(a) * r,
      bz = Math.sin(a) * r,
      lean = rnd(0.05, 0.18);
    const tx = bx + Math.cos(a) * lean,
      tz = bz + Math.sin(a) * lean;
    const px = -Math.sin(a) * w,
      pz = Math.cos(a) * w;
    const P = b.P,
      Nn = b.N,
      C = b.C,
      U = b.U,
      D = b.D;
    const verts: [Vert, Vert, Vert] = [
      [bx - px, 0, bz - pz, 0],
      [bx + px, 0, bz + pz, 0],
      [tx, hh, tz, 1],
    ];
    for (const [vx, vy, vz, s] of verts) {
      P.push(vx, vy, vz);
      Nn.push(0, 1, 0);
      const c = col(dark).clone().lerp(col(tip), s);
      C.push(c.r, c.g, c.b);
      U.push(0, 0);
      D.push(0, s, 0, 0);
    }
    for (const [vx, vy, vz, s] of [verts[0], verts[2], verts[1]]) {
      P.push(vx, vy, vz);
      Nn.push(0, 1, 0);
      const c = col(dark).clone().lerp(col(tip), s);
      C.push(c.r, c.g, c.b);
      U.push(0, 0);
      D.push(0, s, 0, 0);
    }
  }
  return b.toGeometry();
}
