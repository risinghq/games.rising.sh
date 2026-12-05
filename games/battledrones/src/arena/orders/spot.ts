import { BUILDINGS, ECONOMY, GOLIATH } from "../../sim/balance";
import { canPlaceBuilding } from "../../sim/economy";
import { anchoredGoliaths } from "../../sim/goliath";
import type { BuildingKind, Faction, World } from "../../sim/types";
import {
  buildingCenter,
  distToBuilding,
  hqOf,
  inBounds,
  isResource,
} from "../../sim/world";
import { frameOf } from "../frame";

/** Would this footprint leave no free tile along any side (walling in)? (ai/commander.ts tooCramped) */
function tooCramped(w: World, tx: number, ty: number, size: number): boolean {
  let free = 0;
  for (let i = -1; i <= size; i++)
    for (const [x, y] of [
      [tx + i, ty - 1],
      [tx + i, ty + size],
      [tx - 1, ty + i],
      [tx + size, ty + i],
    ] as [number, number][]) {
      if (!inBounds(w, x, y)) continue;
      if (w.occupancy[y * w.width + x] === 0) free++;
    }
  return free < (size + 2) * 2;
}

/**
 * Where to put a building nobody chose a spot for (world top-left), the way
 * the built-in commander picks: production by the HQ, defences and radar
 * toward the enemy, a depot by the nearest field no drop-off serves. Found
 * in the side's own frame, so mirror-image bases get mirror-image spots.
 * `near` (world point) overrides the anchor.
 */
export function suggestSpot(
  w: World,
  side: Faction,
  kind: BuildingKind,
  near?: { x: number; y: number },
): [number, number] | null {
  const fr = frameOf(w, side);
  const hq = hqOf(w, side);
  const size = BUILDINGS[kind].size;
  const own = [...w.buildings.values()].filter((b) => b.faction === side);
  const bases = own.filter((b) => !b.outpost);
  const framed = (p: { x: number; y: number }) => fr.pt(p.x, p.y);
  const goliaths = anchoredGoliaths(w, side).sort((a, b) => {
    const ap = framed(a);
    const bp = framed(b);
    return ap.y - bp.y || ap.x - bp.x || a.id - b.id;
  });
  if (bases.length === 0 && goliaths.length === 0) return null;
  const home = framed(
    hq || bases[0] ? buildingCenter(hq ?? bases[0]!) : goliaths[0]!,
  );
  const toward = (d: number) => {
    const cx = w.width / 2;
    const cy = w.height / 2;
    const len = Math.max(1, Math.hypot(cx - home.x, cy - home.y));
    return {
      x: home.x + ((cx - home.x) / len) * d,
      y: home.y + ((cy - home.y) / len) * d,
    };
  };
  let anchor = near ? fr.pt(near.x, near.y) : home;
  if (!near) {
    if (kind === "turret" || kind === "sam-site") anchor = toward(5);
    else if (kind === "radar") anchor = toward(4);
    else if (kind === "depot") {
      // the nearest field (own frame scan order) that no drop-off already serves
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      const drops = own.filter((b) => BUILDINGS[b.kind].dropOff);
      for (let fy = 0; fy < w.height; fy++)
        for (let fx = 0; fx < w.width; fx++) {
          const [tx, ty] = fr.worldTile(fx, fy);
          if (!isResource(w, ty * w.width + tx)) continue;
          if (drops.some((b) => distToBuilding(b, tx + 0.5, ty + 0.5) < 7))
            continue;
          if (
            goliaths.some((g) => Math.hypot(g.x - tx - 0.5, g.y - ty - 0.5) < 7)
          )
            continue;
          const d = Math.hypot(fx + 0.5 - home.x, fy + 0.5 - home.y);
          if (d < bestD) [best, bestD] = [{ x: fx + 0.5, y: fy + 0.5 }, d];
        }
      if (best) anchor = best;
    }
  }
  let spot: [number, number] | null = null;
  let bestScore = Infinity;
  const r =
    Math.max(ECONOMY.buildRadius, goliaths.length ? GOLIATH.buildRing : 0) +
    size;
  for (const root of [...bases.map(buildingCenter), ...goliaths]) {
    const c = framed(root);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const fx = Math.round(c.x + dx - size / 2);
        const fy = Math.round(c.y + dy - size / 2);
        const score = Math.hypot(
          fx + size / 2 - anchor.x,
          fy + size / 2 - anchor.y,
        );
        if (score >= bestScore) continue;
        const [tx, ty] = fr.worldTopLeft(kind, fx, fy);
        if (!canPlaceBuilding(w, side, kind, tx, ty)) continue;
        if (size > 1 && tooCramped(w, tx, ty, size)) continue;
        spot = [tx, ty];
        bestScore = score;
      }
  }
  return spot;
}
