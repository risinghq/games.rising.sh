import { BUILDINGS, ECONOMY, GOLIATH } from "../../sim/balance";
import { canPlaceBuilding } from "../../sim/economy";
import { anchoredGoliaths } from "../../sim/goliath";
import type {
  Building,
  BuildingKind,
  Faction,
  Unit,
  World,
} from "../../sim/types";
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

type Point = { x: number; y: number };

/** A side's base as suggestSpot reads it, in the side's own frame. */
interface Base {
  w: World;
  side: Faction;
  fr: ReturnType<typeof frameOf>;
  own: Building[];
  /** Its buildings that are not outposts: build rings centre on these. */
  bases: Building[];
  /** Its anchored Goliaths in frame reading order: they build too. */
  goliaths: Unit[];
  /** The HQ, else the first base, else the first Goliath (framed). */
  home: Point;
}

function baseOf(w: World, side: Faction): Base | null {
  const fr = frameOf(w, side);
  const hq = hqOf(w, side);
  const own = [...w.buildings.values()].filter((b) => b.faction === side);
  const bases = own.filter((b) => !b.outpost);
  const goliaths = anchoredGoliaths(w, side).sort((a, b) => {
    const ap = fr.pt(a.x, a.y);
    const bp = fr.pt(b.x, b.y);
    return ap.y - bp.y || ap.x - bp.x || a.id - b.id;
  });
  if (bases.length === 0 && goliaths.length === 0) return null;
  const root = hq || bases[0] ? buildingCenter(hq ?? bases[0]!) : goliaths[0]!;
  const home = fr.pt(root.x, root.y);
  return { w, side, fr, own, bases, goliaths, home };
}

/** `d` tiles from home toward the map's centre. */
function toward(b: Base, d: number): Point {
  const cx = b.w.width / 2;
  const cy = b.w.height / 2;
  const len = Math.max(1, Math.hypot(cx - b.home.x, cy - b.home.y));
  return {
    x: b.home.x + ((cx - b.home.x) / len) * d,
    y: b.home.y + ((cy - b.home.y) / len) * d,
  };
}

/** The nearest field (own frame scan order) that no drop-off or Goliath already serves. */
function unservedField(b: Base): Point | null {
  const { w, fr, home, goliaths } = b;
  const drops = b.own.filter((o) => BUILDINGS[o.kind].dropOff);
  let best: Point | null = null;
  let bestD = Infinity;
  for (let fy = 0; fy < w.height; fy++)
    for (let fx = 0; fx < w.width; fx++) {
      const [tx, ty] = fr.worldTile(fx, fy);
      if (!isResource(w, ty * w.width + tx)) continue;
      if (drops.some((o) => distToBuilding(o, tx + 0.5, ty + 0.5) < 7))
        continue;
      if (goliaths.some((g) => Math.hypot(g.x - tx - 0.5, g.y - ty - 0.5) < 7))
        continue;
      const d = Math.hypot(fx + 0.5 - home.x, fy + 0.5 - home.y);
      if (d < bestD) [best, bestD] = [{ x: fx + 0.5, y: fy + 0.5 }, d];
    }
  return best;
}

/** What a building of `kind` should sit nearest, in frame. */
function anchorFor(b: Base, kind: BuildingKind): Point {
  if (kind === "turret" || kind === "sam-site") return toward(b, 5);
  if (kind === "radar") return toward(b, 4);
  if (kind === "depot") return unservedField(b) ?? b.home;
  return b.home;
}

/** The placeable footprint nearest `anchor` within reach of a base or Goliath (world top-left). */
function nearestSpot(
  b: Base,
  kind: BuildingKind,
  anchor: Point,
): [number, number] | null {
  const { w, side, fr, goliaths } = b;
  const size = BUILDINGS[kind].size;
  const r =
    Math.max(ECONOMY.buildRadius, goliaths.length ? GOLIATH.buildRing : 0) +
    size;
  let spot: [number, number] | null = null;
  let bestScore = Infinity;
  for (const root of [...b.bases.map(buildingCenter), ...goliaths]) {
    const c = fr.pt(root.x, root.y);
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
  near?: Point,
): [number, number] | null {
  const b = baseOf(w, side);
  if (!b) return null;
  const anchor = near ? b.fr.pt(near.x, near.y) : anchorFor(b, kind);
  return nearestSpot(b, kind, anchor);
}
