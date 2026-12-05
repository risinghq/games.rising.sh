import { hypot } from "../fmath";
import { Terrain } from "../types";
import { terrainAt } from "../world";
import type { GrowContext } from "./context";
import type { Crossings } from "./crossings";
import { OPEN, S, isGround } from "./geometry";
import type { Pt } from "../maps/def";
import type { Reach } from "./reach";

/** Roads from the HQ down the ground path to the two nearest bridgeheads. */
export function layRoads(
  { p, w, bc }: GrowContext,
  { blue }: Reach,
  { spans }: Crossings,
): void {
  const at = (e: Pt) => blue[Math.floor(e[1]) * S + Math.floor(e[0])] ?? -1;
  // each bridge's near end (by ground distance), nearest bridges first
  const heads = spans
    .map(([a, b]) =>
      at(a) >= 0 && (at(b) < 0 || at(a) <= at(b))
        ? { e: a, d: at(a) }
        : { e: b, d: at(b) },
    )
    .filter((h) => h.d > 0)
    .sort((a, b) => a.d - b.d || a.e[0] - b.e[0]);
  const roads: Pt[] = [];
  for (const h of heads) {
    if (roads.length >= 2) break;
    if (roads.some((q) => hypot(q[0] - h.e[0], q[1] - h.e[1]) < 10)) continue;
    roads.push(h.e);
    const path = walkDownhill(blue, h.e, bc);
    p.stroke(pullTaut(w, path), 2, Terrain.Road, 0, OPEN);
  }
}

/** Waypoints from a bridgehead down the distance field to the HQ, leaning toward it. */
function walkDownhill(blue: Int32Array, from: Pt, bc: Pt): Pt[] {
  let i = Math.floor(from[1]) * S + Math.floor(from[0]);
  const path: Pt[] = [];
  for (let guard = 0; guard < 400 && blue[i]! > 2; guard++) {
    const x = i % S;
    const y = (i / S) | 0;
    if (guard % 4 === 0) path.push([x + 0.5, y + 0.5]);
    let nx = -1;
    let best = Infinity;
    for (let oy = -1; oy <= 1; oy++)
      for (let ox = -1; ox <= 1; ox++) {
        const j = (y + oy) * S + x + ox;
        if (
          (!ox && !oy) ||
          x + ox < 0 ||
          x + ox >= S ||
          y + oy < 0 ||
          y + oy >= S ||
          blue[j]! < 0 ||
          blue[j]! >= blue[i]!
        )
          continue;
        // diagonal steps only between passable tiles, so the road never cuts a corner
        if (
          ox &&
          oy &&
          (blue[y * S + x + ox]! < 0 || blue[(y + oy) * S + x]! < 0)
        )
          continue;
        const s =
          blue[j]! * 10 + hypot(x + ox + 0.5 - bc[0], y + oy + 0.5 - bc[1]);
        if (s < best) {
          best = s;
          nx = j;
        }
      }
    if (nx < 0) break;
    i = nx;
  }
  path.push(bc);
  return path;
}

/** Pull a staircase taut: straight runs wherever the ground between is clear. */
function pullTaut(w: GrowContext["w"], path: Pt[]): Pt[] {
  const clearRun = (a: Pt, b: Pt) => {
    const l = hypot(b[0] - a[0], b[1] - a[1]);
    for (let k = 0; k <= l * 3; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / (l * 3 || 1);
      const y = a[1] + ((b[1] - a[1]) * k) / (l * 3 || 1);
      for (const [ox, oy] of [
        [0, 0],
        [0.7, 0],
        [-0.7, 0],
        [0, 0.7],
        [0, -0.7],
      ])
        if (!isGround(terrainAt(w, Math.floor(x + ox!), Math.floor(y + oy!))))
          return false;
    }
    return true;
  };
  const taut: Pt[] = [path[0]!];
  for (let a = 0; a < path.length - 1;) {
    let b = path.length - 1;
    while (b > a + 1 && !clearRun(path[a]!, path[b]!)) b--;
    taut.push(path[b]!);
    a = b;
  }
  return taut;
}
