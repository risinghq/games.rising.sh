import { hypot } from "../fmath";
import { turnTile } from "../sides";
import { Terrain, type World } from "../types";
import { inBounds, setTerrain, terrainAt } from "../world";
import type { MapDef, Pt } from "./def";
import { Painter } from "./painter";

/** Lay down a map's terrain: the classic layout, a generated grid, or the painted shapes with clear ground at the HQs. */
export function paintTerrain(w: World, def: MapDef): void {
  if (def.id === "proving-grounds") createClassicTerrain(w);
  else if (def.random) {
    const g = def.random.terrain;
    for (let i = 0; i < g.length; i++)
      setTerrain(w, i % def.size, Math.floor(i / def.size), g[i] as Terrain);
  } else {
    def.paint(new Painter(w, def.seed, def.players === 4));
    clearBase(w, def);
  }
}

/** The original MVP map layout, tile for tile. */
function createClassicTerrain(w: World): void {
  const S = w.width;
  const mirror = (tx: number, ty: number): Pt => [S - 1 - tx, S - 1 - ty];
  const both = (tx: number, ty: number, t: Terrain) => {
    if (inBounds(w, tx, ty)) setTerrain(w, tx, ty, t);
    const [mx, my] = mirror(tx, ty);
    if (inBounds(w, mx, my)) setTerrain(w, mx, my, t);
  };
  // Central ridge with two gaps (chokepoints), running NW–SE across the middle.
  for (let i = -14; i <= 14; i++) {
    const tx = 24 + i;
    const ty = 24 - Math.round(i * 0.35);
    if (Math.abs(i) === 5 || Math.abs(i) === 6) continue; // the gaps
    both(tx, ty, Terrain.Rock);
    both(tx, ty + 1, Terrain.Rock);
  }
  // Rock clusters shielding each base's flank.
  for (const [cx, cy] of [
    [14, 30],
    [30, 42],
  ] as const)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (Math.abs(dx) + Math.abs(dy) < 2)
          both(cx + dx, cy + dy, Terrain.Rock);
  // Home scrap field near the blue base (mirrored for red).
  for (let ty = 36; ty <= 38; ty++)
    for (let tx = 12; tx <= 14; tx++) both(tx, ty, Terrain.Scrap);
  // Contested central field (self-mirroring around the centre).
  for (let ty = 22; ty <= 25; ty++)
    for (let tx = 22; tx <= 25; tx++)
      if (w.terrain[ty * S + tx] === Terrain.Ground)
        setTerrain(w, tx, ty, Terrain.Scrap);
  // Side fields on the open western flank (mirrored: red's on the east):
  // the second field each side expands to once the home field runs dry,
  // out on the lane that skirts the ridge, so holding it takes an army.
  for (let ty = 27; ty <= 29; ty++)
    for (let tx = 3; tx <= 5; tx++) both(tx, ty, Terrain.Scrap);
}

/** Guarantee open, buildable ground around each HQ. */
export function clearBase(w: World, def: MapDef): void {
  const [hx, hy] = def.hq;
  const cx = hx + 1.5;
  const cy = hy + 1.5;
  const keep = new Set<Terrain>([Terrain.Road, Terrain.Scrap, Terrain.Crystal]);
  for (let ty = 0; ty < w.height; ty++)
    for (let tx = 0; tx < w.width; tx++) {
      const d = hypot(tx + 0.5 - cx, ty + 0.5 - cy);
      if (d > 5.2) continue;
      const copies: Pt[] =
        def.players === 4
          ? [0, 1, 2, 3].map((q) => turnTile(q, w.width, w.height, tx, ty))
          : [
              [tx, ty],
              [w.width - 1 - tx, w.height - 1 - ty],
            ];
      for (const [x, y] of copies)
        if (!keep.has(terrainAt(w, x, y))) setTerrain(w, x, y, Terrain.Ground);
    }
}
