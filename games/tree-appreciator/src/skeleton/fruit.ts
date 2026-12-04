import type { FruitSpec, Tree } from "../types.js";
import { RNG, V3 } from "../util.js";
import { sampleSpine } from "./spine.js";

export function placeFruit(T: Tree, F: FruitSpec, seed: number): void {
  const r = new RNG(seed);
  const tips = T.branches.filter((b) => b.level === T.maxLevel && b.leafy);
  r.shuffle(tips);
  const want = r.ri(F.count),
    palette = r.pick(F.colors);
  T.fruitPalette = palette;
  const P0 = new V3();
  for (let i = 0; i < tips.length && T.fruits.length < want; i++) {
    const b = tips[i];
    sampleSpine(b.pts, r.range(0.55, 0.95), P0);
    const size = F.size * r.range(0.85, 1.15);
    const p = P0.clone();
    p.y -= size * 1.25;
    if (T.fruits.some((f) => f.p.distanceTo(p) < size * 3)) continue;
    T.fruits.push({
      p,
      s: size,
      ci: r.int(0, palette.length - 1),
      branch: b.id,
      t: 0,
    });
  }
}
