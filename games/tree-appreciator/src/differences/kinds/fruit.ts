import {
  branchSpots,
  clearView,
  freeOK,
  frontOK,
  outOf,
  treeOf,
} from "../placement.js";
import { clamp } from "../../util.js";
import type { DiffKind } from "../types.js";

export const FRUIT_KINDS: Record<string, DiffKind> = {
  fruit: {
    d: 2.4,
    ok: (c) => c.T0.fruits.length > 4,
    apply(ctx, side) {
      const T = treeOf(ctx, side);
      const cands = ctx.rng.shuffle(
        T.fruits.filter(
          (f) =>
            !f.gone &&
            outOf(ctx, f.p) > 0.55 &&
            frontOK(ctx, f.p) &&
            !ctx.touched.has(f.branch),
        ),
      );
      for (const f of cands) {
        if (!freeOK(ctx, f.p, 0.55) || !clearView(ctx, f.p, 5)) continue;
        f.color = T.fruitPalette?.[0] === "#c8322a" ? "#e6c14a" : "#c8322a";
        ctx.touched.add(f.branch);
        return {
          anchor: f.p.clone(),
          radius: 0.55,
          text: (s) => `One fruit in the ${s} tree ripened a different colour.`,
        };
      }
      return null;
    },
  },
  extrafruit: {
    d: 2.7,
    ok: (c) => c.T0.fruits.length > 4,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: [ctx.A.maxLevel],
        tMin: 0.6,
        tMax: 0.95,
        minOut: 0.6,
        minYN: 0.3,
      })) {
        const sz = ctx.spec.fruit!.size,
          p = s.p.clone();
        p.y -= sz * 1.25;
        if (
          ctx.A.fruits.some((f) => f.p.distanceTo(p) < 0.7) ||
          !freeOK(ctx, p, 0.55) ||
          !clearView(ctx, p, 5)
        )
          continue;
        treeOf(ctx, side).fruits.push({
          p,
          s: sz,
          ci: 0,
          branch: s.b.id,
          t: clamp(s.b.t1 + 0.12, 0, 0.97),
        });
        ctx.touched.add(s.b.id);
        return {
          anchor: p,
          radius: 0.55,
          text: (s2) => `The ${s2} tree has an extra apple here.`,
        };
      }
      return null;
    },
  },
};
