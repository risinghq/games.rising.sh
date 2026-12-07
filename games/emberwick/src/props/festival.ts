import { PI, V3, lerp } from "../core/shared.js";
import { B } from "../core/geometry/builder.js";
import { box, lathe } from "../core/geometry/primitives.js";
import type { GeomColor, GeomVec3 } from "./context.js";

export function festivalLine(
  a: GeomVec3,
  b: GeomVec3,
  sag: number,
  n: number,
  colors: GeomColor[],
) {
  // catenary of little lanterns between two posts (frame coords [x,y,z])
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push(
      new V3(
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t) - Math.sin(t * PI) * sag,
        lerp(a[2], b[2], t),
      ),
    );
  }
  for (let i = 0; i < 24; i++) {
    const p0 = pts[i]!,
      p1 = pts[i + 1]!,
      L = p0.distanceTo(p1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const yaw = Math.atan2(-(p1.z - p0.z), p1.x - p0.x);
    const pitch = Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z));
    box(mid.x, mid.y - 0.01, mid.z, L + 0.02, 0.02, 0.02, 0x3a2a1e, 0, {
      ry: yaw,
      rz: pitch,
      occ: 0,
    });
  }
  const out = [];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      p = new V3(
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t) - Math.sin(t * PI) * sag,
        lerp(a[2], b[2], t),
      );
    const c = colors[i % colors.length]!;
    box(p.x, p.y - 0.06, p.z, 0.012, 0.06, 0.012, 0x3a2a1e, 0, { occ: 0 });
    lathe(
      p.x,
      p.y - 0.32,
      p.z,
      [
        [0.001, 0],
        [0.08, 0.03],
        [0.11, 0.13],
        [0.08, 0.24],
        [0.001, 0.26],
      ],
      8,
      c,
      0,
      { em: -1.25, occ: 0 },
    );
    out.push({ p: B.wp(p.x, p.y - 0.2, p.z), c });
  }
  return out;
}
