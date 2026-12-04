import {
  clearView,
  freeOK,
  frontOK,
  leafCount,
  outOf,
  subtreeCands,
  touchAround,
  treeOf,
  visibleShare,
} from "../placement.js";
import type { SubtreeCand, SubtreeFilter } from "../placement.js";
import {
  removeSubtree,
  rotateSubtree,
  sampleSpine,
  stripLeaves,
  subtreeCentroid,
  subtreeExtent,
  subtreeIds,
  truncateBranch,
} from "../../skeleton/index.js";
import { DEG, UP, V3, clamp } from "../../util.js";
import type { DiffCtx, DiffKind, Placement, Side } from "../types.js";

interface SubtreeOptions extends Omit<SubtreeFilter, "levels"> {
  levels: readonly number[] | ((ctx: DiffCtx) => readonly number[]);
  /** Smallest share of the subtree's leaves the player can see. */
  vis?: number;
  rMin?: number;
  rMax?: number;
}
type SubtreeChange = (
  ctx: DiffCtx,
  side: Side,
  k: SubtreeCand,
  r: number,
) => Placement | null;

function subtreeKind(
  d: number,
  ok: (ctx: DiffCtx) => boolean,
  o: SubtreeOptions,
  mutate: SubtreeChange,
): DiffKind {
  return {
    d,
    ok,
    apply(ctx, side) {
      const lv = typeof o.levels === "function" ? o.levels(ctx) : o.levels;
      for (const k of subtreeCands(
        ctx,
        Object.assign({}, o, { levels: lv }),
      ).slice(0, 40)) {
        if (o.minLen && k.b.length < o.minLen) continue;
        const r = clamp(
          subtreeExtent(ctx.A, k.ids, k.c) * 0.85,
          o.rMin || 0.6,
          o.rMax || 2.0,
        );
        if (!freeOK(ctx, k.c, r)) continue;
        if (ctx.T0.leafy && visibleShare(ctx, k.ids) < (o.vis || 0.4)) continue;
        const res = mutate(ctx, side, k, r);
        if (!res) continue;
        touchAround(ctx, k.b);
        return res;
      }
      return null;
    },
  };
}

export const BRANCH_KINDS: Record<string, DiffKind> = {
  absent: subtreeKind(
    1.5,
    () => true,
    {
      levels: (c) => (c.T0.leafy ? (c.easy ? [1, 2] : [2]) : [1, 2]),
      minLeaves: 0,
      maxLeaves: 110,
      minOut: 0.5,
      vis: 0.42,
      rMax: 2.2,
    },
    (ctx, side, k, r) => {
      if (ctx.T0.leafy && k.nl < (ctx.easy ? 12 : 7)) return null;
      if (!ctx.T0.leafy && k.b.length < 1.0) return null;
      removeSubtree(treeOf(ctx, side), k.b.id);
      return {
        anchor: k.c,
        radius: r,
        text: (s) => `The ${s} tree is missing a branch here.`,
      };
    },
  ),
  wayward: subtreeKind(
    2.6,
    () => true,
    {
      levels: [2],
      minLeaves: 0,
      maxLeaves: 80,
      minOut: 0.5,
      minLen: 1.0,
      vis: 0.35,
    },
    (ctx, side, k) => {
      if (ctx.T0.leafy && k.nl < 8) return null;
      const s = k.b,
        dir = s.pts[s.pts.length - 1]!.clone().sub(s.pts[0]!).normalize();
      const axis = ctx.rng.chance(0.5)
        ? new V3().crossVectors(dir, UP).normalize()
        : UP.clone();
      if (axis.lengthSq() < 0.1) return null;
      const ang = ctx.rng.sign() * ctx.rng.range(30, 42) * DEG,
        T = treeOf(ctx, side);
      rotateSubtree(T, s.id, axis, ang);
      const c1 = subtreeCentroid(T, k.ids);
      let minY = 1e9;
      for (const i of k.ids)
        for (const p of T.branches[i]!.pts) minY = Math.min(minY, p.y);
      const anchor = k.c.clone().lerp(c1, 0.5),
        r = clamp(
          subtreeExtent(ctx.A, k.ids, k.c) * 0.75 + k.c.distanceTo(c1) * 0.5,
          0.7,
          2.2,
        );
      if (minY < 0.6 || !freeOK(ctx, anchor, r)) {
        rotateSubtree(T, s.id, axis, -ang);
        return null;
      }
      return {
        anchor,
        radius: r,
        text: () => "This branch points a different way in each tree.",
      };
    },
  ),
  snapped: {
    d: 1.9,
    ok: () => true,
    apply(ctx, side) {
      for (const s of subtreeCands(ctx, {
        levels: [1, 2],
        minOut: 0.3,
        minLen: 1.5,
      }).slice(0, 40)) {
        const b = s.b,
          frac = ctx.rng.range(0.42, 0.6);
        const cut = sampleSpine(b.pts, frac, new V3());
        if (outOf(ctx, cut) < 0.3 || !frontOK(ctx, cut)) continue;
        const lost = new Set<number>();
        for (const c of b.children)
          if (ctx.A.branches[c]!.attachT > frac - 0.02)
            for (const x of subtreeIds(ctx.A, c)) lost.add(x);
        const lc = lost.size
          ? subtreeCentroid(ctx.A, lost)
          : b.pts[b.pts.length - 1]!.clone();
        const anchor = cut.clone().lerp(lc, 0.45),
          r = clamp(cut.distanceTo(lc) * 0.75 + 0.35, 0.6, 2.0);
        if (
          ctx.T0.leafy &&
          lost.size &&
          (leafCount(ctx.A, lost) < 6 || visibleShare(ctx, lost) < 0.35)
        )
          continue;
        if (!freeOK(ctx, anchor, r)) continue;
        if (!clearView(ctx, cut, 5)) continue;
        truncateBranch(treeOf(ctx, side), b.id, frac);
        touchAround(ctx, b);
        return {
          anchor,
          radius: r,
          text: (s2) => `In the ${s2} tree this limb ends in a fresh break.`,
        };
      }
      return null;
    },
  },
  shaken: subtreeKind(
    2.0,
    (c) => c.season === "winter",
    {
      levels: [1],
      minLeaves: 0,
      minOut: 0.3,
      minYN: 0.15,
      minLen: 1.2,
      vis: 0.35,
      rMin: 0.7,
    },
    (ctx, side, k) => {
      const T = treeOf(ctx, side);
      for (const i of k.ids) T.branches[i]!.noSnow = true;
      for (const l of T.leaves) if (k.ids.has(l.branch)) l.noSnow = true;
      const r = clamp(subtreeExtent(ctx.A, k.ids, k.c) * 0.8, 0.7, 2.0);
      return {
        anchor: k.c,
        radius: r,
        text: (s) => `A bough in the ${s} tree has lost its snow.`,
      };
    },
  ),
  bare: subtreeKind(
    2.2,
    (c) =>
      c.T0.leafy &&
      c.spec.leaves.mode !== "pad" &&
      c.spec.leaves.mode !== "hang",
    {
      levels: [2, 3],
      minLeaves: 8,
      maxLeaves: 40,
      minOut: 0.55,
      minYN: 0.3,
      vis: 0.45,
      rMax: 1.8,
    },
    (ctx, side, k, r) => {
      stripLeaves(treeOf(ctx, side), k.ids);
      return {
        anchor: k.c,
        radius: r,
        text: (s) => `A spray in the ${s} tree has dropped its leaves.`,
      };
    },
  ),
  turn: subtreeKind(
    1.5,
    (c) =>
      c.T0.leafy &&
      !c.spec.evergreen &&
      !(c.T0.bloom && c.T0.bloom.share >= 0.8) &&
      c.season !== "dry",
    {
      levels: (c) => (c.easy ? [1, 2] : [2]),
      minLeaves: 10,
      maxLeaves: 110,
      minOut: 0.45,
      minYN: 0.3,
      vis: 0.5,
    },
    (ctx, side, k, r) => {
      if (!ctx.easy && k.nl > 60) return null;
      const autumn = ctx.season === "autumn";
      const pal = autumn
        ? ["#4f7f2e", "#5e8f36", "#45742a"]
        : ["#d2552a", "#e0782c", "#c4402a", "#e39a33"];
      for (const l of treeOf(ctx, side).leaves)
        if (k.ids.has(l.branch) && !l.tex) l.override = pal;
      return autumn
        ? {
            anchor: k.c,
            radius: r,
            text: (s) => `One bough in the ${s} tree is still summer green.`,
            name: "The Late Green",
          }
        : {
            anchor: k.c,
            radius: r,
            text: (s) => `One bough in the ${s} tree has turned early.`,
          };
    },
  ),
  blossom: subtreeKind(
    1.8,
    (c) => !!c.spec.blossom && c.T0.leafy && c.spec.leaves.mode === "twig",
    {
      levels: [2],
      minLeaves: 10,
      maxLeaves: 60,
      minOut: 0.45,
      minYN: 0.3,
      vis: 0.5,
      rMax: 1.9,
    },
    (ctx, side, k, r) => {
      const T = treeOf(ctx, side);
      if (ctx.T0.bloom) {
        for (const l of T.leaves)
          if (k.ids.has(l.branch)) {
            l.tex = 0;
            l.override = ["#7fae4a", "#8dbb55", "#76a443"];
          }
        return {
          anchor: k.c,
          radius: r,
          text: (s) =>
            `One spray in the ${s} tree has leafed out instead of flowering.`,
        };
      }
      T.forceBloom = ctx.spec.blossom;
      for (const l of T.leaves) if (k.ids.has(l.branch)) l.tex = 1;
      return {
        anchor: k.c,
        radius: r,
        text: (s) => `One spray in the ${s} tree has burst into flower.`,
      };
    },
  ),
};
