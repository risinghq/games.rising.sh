import type { CorePoint } from "../shared.js";
import { clamp } from "../shared.js";
import type { CoreCollider, CoreWalkSurface } from "../physics.js";
import {
  HEADROOM,
  PHYS,
  STEP,
  WATER_Y,
  gridQuery,
  walkHeight,
} from "../physics.js";
import { CARVES, WORLD } from "./layout.js";
import { terrainH } from "./height_cache.js";
import { inCarve } from "./carves.js";

export interface CoreGroundHit {
  h: number;
  blocked: boolean;
  water: boolean;
  surf: CoreWalkSurface | null;
  under: boolean;
}
const _wq: CoreWalkSurface[] = [],
  _cq: CoreCollider[] = [];
const GROUND: CoreGroundHit = {
  h: 0,
  blocked: false,
  water: false,
  surf: null,
  under: false,
};
// ground under (x, z) for something standing at height y. Underground (well below the
// terrain surface) or inside a carved stairwell/cave the terrain is ignored and only
// walkable surfaces count; with nothing to stand on the spot is blocked.
export function groundAt(
  x: number,
  z: number,
  y: number,
  out: CoreGroundHit = GROUND,
): CoreGroundHit {
  const th = terrainH(x, z);
  const under = y < th - 1.0 || (CARVES.length > 0 && inCarve(x, z, y));
  let best = under ? -Infinity : th,
    blocked = false,
    surf: CoreWalkSurface | null = null;
  gridQuery(PHYS.wgrid, x, z, 0, _wq);
  for (const s of _wq) {
    const h = walkHeight(s, x, z);
    if (h === null) continue;
    if (h <= y + STEP) {
      if (h > best) {
        best = h;
        surf = s;
      }
    } else if (h < y + HEADROOM) blocked = true;
  }
  if (best === -Infinity) {
    best = y;
    blocked = true;
  }
  out.h = best;
  out.blocked = blocked;
  out.surf = surf;
  out.under = under;
  out.water = !surf && !under && th < WATER_Y - 0.16;
  return out;
}
export function pushOut(p: CorePoint, r: number, y0: number, y1: number): void {
  for (let it = 0; it < 3; it++) {
    let moved = false;
    gridQuery(PHYS.cgrid, p.x, p.z, r + 0.5, _cq);
    for (const c of _cq) {
      if (c.y1 < y0 || c.y0 > y1 || c.off) continue;
      if (c.t === 1) {
        const dx = p.x - c.cx,
          dz = p.z - c.cz,
          d = Math.hypot(dx, dz),
          m = r + c.r;
        if (d < m) {
          if (d > 1e-5) {
            p.x += (dx / d) * (m - d);
            p.z += (dz / d) * (m - d);
          } else p.x += m;
          moved = true;
        }
        continue;
      }
      const dx = p.x - c.cx,
        dz = p.z - c.cz;
      const lx = dx * c.c + dz * c.s,
        lz = -dx * c.s + dz * c.c;
      const qx = clamp(lx, -c.hx, c.hx),
        qz = clamp(lz, -c.hz, c.hz);
      let ex = lx - qx,
        ez = lz - qz;
      const d2 = ex * ex + ez * ez;
      if (d2 >= r * r) continue;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2),
          k = (r - d) / d;
        ex *= k;
        ez *= k;
      } else {
        const px = c.hx - Math.abs(lx),
          pz = c.hz - Math.abs(lz);
        if (px < pz) {
          ex = (lx >= 0 ? 1 : -1) * (px + r);
          ez = 0;
        } else {
          ez = (lz >= 0 ? 1 : -1) * (pz + r);
          ex = 0;
        }
      }
      p.x += ex * c.c - ez * c.s;
      p.z += ex * c.s + ez * c.c;
      moved = true;
    }
    const wx = p.x - WORLD.cx,
      wz = p.z - WORLD.cz,
      rr = Math.hypot(wx, wz);
    if (rr > WORLD.r) {
      p.x = WORLD.cx + (wx * WORLD.r) / rr;
      p.z = WORLD.cz + (wz * WORLD.r) / rr;
    }
    if (!moved) break;
  }
}
