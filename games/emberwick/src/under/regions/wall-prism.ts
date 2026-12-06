// ---- regions: one wall segment as geometry and collider ---------------------------------------------------------------------------
import type { CoreVec3 } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B, UD0 } from "../../core/geometry/builder.js";
import type { CoreEmitOpts } from "../../core/geometry/emission.js";
import { quad } from "../../core/geometry/primitives.js";
import { addColW } from "../../core/physics.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import type { RegionUnderRegion, RegionUnderStyle } from "../state.js";
import { UGP } from "../state.js";
import { ugFloorAt } from "./shapes.js";

export const UG_WALL_FOOT = 0.45;
const UG_WALL_COLLIDER_FOOT = 0.5;
export const UG_WALL_MIN_HEIGHT = 0.05;

// A wall slab along a→b, `T` thick, going outwards from the inner face (normal nix, niz).
// The bottom runs `UG_WALL_FOOT` below the lower end; ta and tb are the tops at a and b.
function ugWallPrism(
  a: RegionPoint,
  b: RegionPoint,
  nix: number,
  niz: number,
  T: number,
  ya: number,
  yb: number,
  ta: number,
  tb: number,
  st: RegionUnderStyle,
  kind = 1,
) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L2 = dx * dx + dz * dz,
    k = (yb - ya) / L2;
  B.ud = {
    fy: ya - k * (dx * a[0] + dz * a[1]),
    ax: k * dx,
    az: k * dz,
    nx: nix,
    nz: niz,
    k: kind,
  };
  const ox = -nix * T,
    oz = -niz * T,
    bot = Math.min(ya, yb) - UG_WALL_FOOT;
  const A0: CoreVec3 = [a[0], bot, a[1]],
    B0: CoreVec3 = [b[0], bot, b[1]],
    A1: CoreVec3 = [a[0], ta, a[1]],
    B1: CoreVec3 = [b[0], tb, b[1]];
  const A0o: CoreVec3 = [a[0] + ox, bot, a[1] + oz],
    B0o: CoreVec3 = [b[0] + ox, bot, b[1] + oz],
    A1o: CoreVec3 = [a[0] + ox, ta, a[1] + oz],
    B1o: CoreVec3 = [b[0] + ox, tb, b[1] + oz];
  const oo: CoreEmitOpts = { occ: 0, uv: 0 };
  quad(A0, B0, B1, A1, st.wall, st.pat, oo); // inner face
  quad(B0o, A0o, A1o, B1o, st.out, st.pat, oo); // outer face
  quad(A1, B1, B1o, A1o, st.top, PAT.NOISE, oo); // top (section colour)
  quad(A0o, A0, A1, A1o, st.out, st.pat, oo); // end at a
  quad(B0, B0o, B1o, B1, st.out, st.pat, oo); // end at b
  quad(A0o, B0o, B0, A0, st.top, 0, oo); // underside
  B.ud = UD0;
}

// A wall of region r along a→b: geometry, the line used by the map, and a collider.
export function ugWall(
  r: RegionUnderRegion,
  a: RegionPoint,
  b: RegionPoint,
  nix: number,
  niz: number,
) {
  const st = r.style,
    T = r.T ?? st.T;
  const ya = ugFloorAt(r, a[0], a[1]),
    yb = ugFloorAt(r, b[0], b[1]);
  const ta = Math.min(ya + r.h, r.ceil),
    tb = Math.min(yb + r.h, r.ceil);
  if (ta < ya + UG_WALL_MIN_HEIGHT && tb < yb + UG_WALL_MIN_HEIGHT) return;
  const topA = Math.max(ta, ya + UG_WALL_MIN_HEIGHT),
    topB = Math.max(tb, yb + UG_WALL_MIN_HEIGHT);
  ugWallPrism(a, b, nix, niz, T, ya, yb, topA, topB, st);
  (UGP.walls || (UGP.walls = [])).push([a, b]);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / L,
    uz = (b[1] - a[1]) / L;
  addColW(
    (a[0] + b[0]) / 2 - (nix * T) / 2,
    (a[1] + b[1]) / 2 - (niz * T) / 2,
    L / 2,
    T / 2,
    ux,
    uz,
    Math.min(ya, yb) - UG_WALL_COLLIDER_FOOT,
    Math.max(ta, tb),
    "ug",
  );
  if (r.onWall) r.onWall(r, a, b, nix, niz, ya, yb);
}
