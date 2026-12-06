// character controller: slide along colliders, climb ramps, block steps & water
import type { CorePoint } from "../shared.js";
import type { CoreWalkSurface } from "../physics.js";
import { DROP, STEP } from "../physics.js";
import { mountainH } from "./height-cache.js";
import type { CoreGroundHit } from "./ground.js";
import { groundAt, pushOut } from "./ground.js";

export interface CoreMover {
  x: number;
  y: number;
  z: number;
  r: number;
  vy?: number;
  floorSurf?: CoreWalkSurface | null;
}
const _mp: CorePoint = { x: 0, z: 0 },
  _mg: CoreGroundHit = {
    h: 0,
    blocked: false,
    water: false,
    surf: null,
    under: false,
  };
function tryMove(ch: CoreMover, nx: number, nz: number): boolean {
  _mp.x = nx;
  _mp.z = nz;
  pushOut(_mp, ch.r, ch.y + 0.3, ch.y + 1.55);
  groundAt(_mp.x, _mp.z, ch.y, _mg);
  if (_mg.blocked || _mg.h > ch.y + STEP || _mg.water) return false;
  if (!_mg.surf && !_mg.under) {
    // bare hillside: too steep to climb, and the high mountain is off limits
    const rise = _mg.h - ch.y;
    if (
      rise > 0.02 &&
      rise > Math.max(Math.hypot(_mp.x - ch.x, _mp.z - ch.z), 0.01) * 0.95
    )
      return false;
    if (mountainH(_mp.x, _mp.z) > 9.5) return false;
  }
  return true;
}
export function moveChar(
  ch: CoreMover,
  dx: number,
  dz: number,
  dt: number,
): boolean {
  let ok = tryMove(ch, ch.x + dx, ch.z + dz);
  if (!ok && (dx || dz))
    ok = tryMove(ch, ch.x + dx, ch.z) || tryMove(ch, ch.x, ch.z + dz);
  if (!ok) {
    ok = tryMove(ch, ch.x, ch.z);
    if (!ok) return false;
  }
  const mvx = _mp.x - ch.x,
    mvz = _mp.z - ch.z;
  ch.x = _mp.x;
  ch.z = _mp.z;
  const h = _mg.h;
  if (h >= ch.y - DROP && (ch.vy || 0) >= -0.01) {
    ch.y = h;
    ch.vy = 0;
  } else {
    ch.vy = (ch.vy || 0) - 24 * dt;
    ch.y = Math.max(h, ch.y + ch.vy * dt);
    if (ch.y <= h + 1e-4) {
      ch.y = h;
      ch.vy = 0;
    }
  }
  ch.floorSurf = _mg.surf;
  return Math.hypot(mvx, mvz) > 1e-5;
}
