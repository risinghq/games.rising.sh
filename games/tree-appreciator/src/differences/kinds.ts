import type * as THREE from "three";
import { BIRDS } from "../data.js";
import {
  addDecor,
  branchSpots,
  clearAround,
  clearView,
  faceViewer,
  freeOK,
  frontOK,
  leafCount,
  outOf,
  outwardOf,
  pickAz,
  relX,
  relZ,
  subtreeCands,
  touchAround,
  treeOf,
  trunkSpot,
  visibleShare,
} from "./placement.js";
import type { SubtreeCand, SubtreeFilter } from "./placement.js";
import {
  removeSubtree,
  rotateSubtree,
  sampleSpine,
  stripLeaves,
  subtreeCentroid,
  subtreeExtent,
  subtreeIds,
  truncateBranch,
} from "../skeleton.js";
import { DEG, UP, V3, clamp } from "../util.js";
import type { DiffCtx, DiffKind, Placement, Side, Variant } from "./types.js";

/* ----- the kinds ----- */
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
export const DIFF: Record<string, DiffKind> = {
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
  knothole: trunkKind(
    "knothole",
    1.9,
    0.9,
    (s) => `A knothole, only in the ${s} tree.`,
  ),
  burl: trunkKind(
    "burl",
    2.3,
    0.85,
    (s) => `A burl swells from the ${s} trunk.`,
  ),
  lichen: trunkKind(
    "lichen",
    2.8,
    0.9,
    (s) => `A patch of lichen grows on the ${s} trunk.`,
  ),
  heart: trunkKind(
    "heart",
    2.2,
    0.9,
    (s) => `Someone carved a heart into the ${s} tree.`,
    "eye",
  ),
  snail: trunkKind(
    "snail",
    2.6,
    0.8,
    (s) => `A snail is climbing the ${s} trunk.`,
    "low",
  ),
  birdhouse: trunkKind(
    "birdhouse",
    1.4,
    1.3,
    (s) => `A birdhouse is nailed to the ${s} trunk.`,
    "high",
  ),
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
  mistletoe: perchKind(
    "mistletoe",
    1.6,
    (c) => c.season === "winter" && !c.spec.evergreen,
    {
      levels: [1, 2],
      minYN: 0.45,
      minOut: 0.35,
      maxOut: 1.0,
      scale: 1.05,
      lift: 0.1,
      text: (s) => `A ball of mistletoe grows in the ${s} tree.`,
    },
  ),
  bird: perchKind("bird", 1.2, () => true, {
    levels: [1, 2],
    minYN: 0.3,
    minOut: 0.5,
    maxOut: 1.08,
    minHoriz: 0.55,
    scale: 0.52,
    pick: pickBird,
    text: (s, v) => `A ${birdName(v)}, perched in the ${s} tree only.`,
  }),
  owl: perchKind("owl", 1.3, () => true, {
    levels: [1],
    minYN: 0.25,
    minOut: 0.38,
    maxOut: 0.95,
    minHoriz: 0.5,
    scale: 0.58,
    pick: (c) => c.rng.pick(["#7a5c42", "#8a857a", "#9b7a55"]),
    w: (c) => (c.mood === "night" ? 3 : c.mood === "dusk" ? 2 : 0.6),
    text: (s) => `An owl keeps watch from the ${s} tree.`,
  }),
  squirrel: perchKind("squirrel", 1.5, () => true, {
    levels: [1],
    minYN: 0.15,
    minOut: 0.25,
    maxOut: 0.8,
    minHoriz: 0.45,
    scale: 0.58,
    pick: (c) => c.rng.pick(["#a0522d", "#8b8682", "#9a5a32"]),
    text: (s) => `A squirrel is busy in the ${s} tree.`,
  }),
  nest: {
    d: 1.8,
    ok: () => true,
    apply(ctx, side) {
      const cands = ctx.rng.shuffle(
        ctx.A.branches.filter(
          (b) =>
            !b.gone &&
            !b.isRoot &&
            (b.level === 1 || b.level === 2) &&
            !ctx.touched.has(b.id) &&
            !ctx.touched.has(b.parent),
        ),
      );
      for (const b of cands.slice(0, 60)) {
        const p = sampleSpine(b.pts, 0.08, new V3());
        if (
          p.y / ctx.H < 0.3 ||
          outOf(ctx, p) < 0.25 ||
          outOf(ctx, p) > 0.9 ||
          !frontOK(ctx, p)
        )
          continue;
        const pos = p.clone();
        pos.y += b.rads[0]! * 0.6;
        const c = pos.clone().add(new V3(0, 0.15, 0));
        if (!freeOK(ctx, c, 0.6) || !clearView(ctx, c, 9)) continue;
        clearAround(ctx, c, 0.55);
        addDecor(ctx, side, {
          type: "nest",
          pos,
          scale: ctx.S * 0.58,
          out: faceViewer(ctx, outwardOf(ctx, pos), 0.5),
          popT: ctx.rng.range(0.86, 0.94),
        });
        ctx.touched.add(b.id);
        ctx.touched.add(b.parent);
        return {
          anchor: c,
          radius: 0.6,
          text: (s) => `A nest is tucked into a fork of the ${s} tree.`,
        };
      }
      return null;
    },
  },
  butterfly: {
    d: 2.5,
    w: () => 0.65,
    ok: (c) => c.season !== "winter" && c.mood !== "night",
    apply(ctx, side) {
      for (let k = 0; k < 20; k++) {
        const az = pickAz(ctx),
          y = ctx.H * ctx.rng.range(0.35, 0.68),
          d = ctx.crownR * 1.05 + 0.6;
        const p = new V3(
          ctx.cx + Math.sin(az) * d,
          y,
          ctx.cz + Math.cos(az) * d,
        );
        if (!freeOK(ctx, p, 0.8)) continue;
        const cols = ["#f08a24", "#3b7be0", "#f2d34a", "#d8432e", "#f4f1ea"];
        addDecor(ctx, side, {
          type: "butterfly",
          pos: p,
          scale: ctx.S * 0.62,
          variant: ctx.rng.pick(cols),
          popT: 0.93,
          sway: false,
        });
        return {
          anchor: p,
          radius: 0.72 * ctx.S + 0.2,
          text: (s) => `A butterfly is visiting the ${s} tree.`,
        };
      }
      return null;
    },
  },
  web: {
    d: 2.7,
    ok: (c) => c.season !== "winter",
    apply(ctx, side) {
      const cands = ctx.rng.shuffle(
        ctx.A.branches.filter(
          (b) =>
            !b.gone && !b.isRoot && b.level === 1 && !ctx.touched.has(b.id),
        ),
      );
      for (const b of cands.slice(0, 40)) {
        const p0 = b.pts[0]!,
          p1 = sampleSpine(b.pts, 0.25, new V3());
        const pos = p0.clone().lerp(p1, 0.5);
        pos.y -= 0.25;
        const o = outwardOf(ctx, pos);
        pos.addScaledVector(o, 0.25);
        if (
          pos.y < 1.2 ||
          !frontOK(ctx, pos) ||
          !freeOK(ctx, pos, 0.7) ||
          !clearView(ctx, pos, 6)
        )
          continue;
        clearAround(ctx, pos, 0.55);
        addDecor(ctx, side, {
          type: "web",
          pos,
          scale: ctx.S * 0.95,
          out: faceViewer(ctx, o, 0.3),
          popT: 0.92,
        });
        ctx.touched.add(b.id);
        return {
          anchor: pos,
          radius: 0.65,
          text: (s) => `A spider has strung a web in the ${s} tree.`,
        };
      }
      return null;
    },
  },
  kite: {
    d: 1.0,
    w: () => 0.6,
    ok: (c) => c.mood !== "night" && c.T0.H > 4,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: [1, 2, 3],
        tMin: 0.7,
        tMax: 0.98,
        minYN: 0.55,
        minOut: 0.7,
      }).slice(0, 50)) {
        const o = outwardOf(ctx, s.p),
          pos = s.p.clone().addScaledVector(o, 0.3);
        pos.y += 0.1;
        const c = pos.clone().add(new V3(0, -0.2, 0));
        if (!freeOK(ctx, c, 1.0) || !clearView(ctx, c, 8)) continue;
        clearAround(ctx, pos, 0.55);
        const up = new V3(ctx.rng.range(-0.6, 0.6), 1, 0).normalize();
        const cols = [
          ["#e04a3a", "#f4d14a"],
          ["#2f6fd6", "#f4f1ea"],
          ["#3f9a5a", "#f2c84b"],
          ["#7a4fc0", "#f08a24"],
        ];
        addDecor(ctx, side, {
          type: "kite",
          pos,
          scale: ctx.S * 0.8,
          out: faceViewer(ctx, o, 0.4),
          up,
          variant: ctx.rng.pick(cols),
          popT: 0.9,
        });
        ctx.touched.add(s.b.id);
        return {
          anchor: c,
          radius: 0.95 * ctx.S + 0.15,
          text: (s2) => `A kite is tangled in the ${s2} tree.`,
        };
      }
      return null;
    },
  },
  swing: {
    d: 1.1,
    w: () => 0.7,
    ok: (c) => c.spec.leaves.mode !== "hang" && c.T0.H > 4.5,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: [1],
        tMin: 0.3,
        tMax: 0.75,
        minHoriz: 0.6,
        minY: 1.9,
        maxY: 4.8,
        minOut: 0.3,
        maxOut: 0.95,
      })) {
        const len = s.p.y - s.r - 0.62;
        if (len < 1.15) continue;
        const pos = s.p.clone();
        pos.y -= s.r * 0.9;
        const seat = pos.clone();
        seat.y -= len;
        const mid = pos.clone().lerp(seat, 0.62);
        if (!frontOK(ctx, seat) || !freeOK(ctx, mid, Math.max(0.8, len * 0.38)))
          continue;
        if (Math.hypot(relX(ctx, seat), relZ(ctx, seat)) < ctx.A.trunkRad + 0.6)
          continue;
        if (!clearView(ctx, seat, 3) || !clearView(ctx, mid, 4)) continue;
        const hz = new V3(s.tg.x, 0, s.tg.z).normalize(),
          out = new V3(-hz.z, 0, hz.x);
        if (out.z < 0) out.negate();
        addDecor(ctx, side, {
          type: "swing",
          pos,
          len,
          scale: 1,
          out,
          popT: 0.88,
        });
        ctx.touched.add(s.b.id);
        return {
          anchor: mid,
          radius: Math.max(0.8, len * 0.38),
          text: (s2) => `A rope swing hangs from the ${s2} tree.`,
        };
      }
      return null;
    },
  },
  lantern: hangKind("lantern", 1.2, {
    w: (c) => (c.mood === "night" ? 3 : c.mood === "dusk" ? 2.2 : 0.8),
    scale: 0.72,
    text: (s) => `A paper lantern hangs in the ${s} tree.`,
  }),
  chime: hangKind("chime", 1.7, {
    scale: 0.88,
    text: (s) => `A wind chime hangs in the ${s} tree.`,
  }),
  ribbon: {
    d: 2.0,
    ok: () => true,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: [1, 2],
        tMin: 0.25,
        tMax: 0.75,
        minY: 1.2,
        maxY: 4.4,
        minOut: 0.3,
        maxOut: 1.0,
        maxR: 0.3,
      })) {
        const c = s.p.clone().add(new V3(0, -0.2, 0));
        if (!freeOK(ctx, c, 0.55) || !clearView(ctx, c, 6)) continue;
        clearAround(ctx, s.p, 0.42);
        const cols = ["#d7263d", "#e8b730", "#2f6fd6", "#f4f1ea"];
        addDecor(ctx, side, {
          type: "ribbon",
          pos: s.p.clone(),
          r: s.r,
          tangent: s.tg.clone(),
          scale: ctx.S * 0.95,
          variant: ctx.rng.pick(cols),
          popT: 0.9,
        });
        ctx.touched.add(s.b.id);
        return {
          anchor: c,
          radius: 0.55,
          text: (s2) => `A ribbon is tied to a branch of the ${s2} tree.`,
        };
      }
      return null;
    },
  },
  door: groundKind("door", 1.6, {
    w: () => 0.7,
    dist: () => -1,
    scale: 1.05,
    text: (s) => `A very small door at the foot of the ${s} tree.`,
  }),
  mushrooms: groundKind("mushrooms", 1.7, {
    ok: (c) => c.season !== "winter" && c.season !== "dry",
    dist: (c) => c.A.trunkRad * 1.3 + c.rng.range(0.3, 0.8),
    scale: 1.3,
    text: (s) => `Fly agarics are growing by the ${s} tree.`,
  }),
  flowers: groundKind("flowers", 2.0, {
    ok: (c) => c.season !== "winter",
    dist: (c) => c.A.trunkRad * 1.3 + c.rng.range(0.7, 1.6),
    scale: 1.35,
    text: (s) => `Wildflowers have come up beside the ${s} tree.`,
  }),
  root: {
    d: 2.2,
    ok: (c) => c.A.trunkRad > 0.22,
    apply(ctx, side) {
      for (let k = 0; k < 12; k++) {
        const az = pickAz(ctx),
          o = new V3(Math.sin(az), 0, Math.cos(az));
        const len = ctx.rng.range(1.3, 2.0) + ctx.A.trunkRad;
        const pts: THREE.Vector3[] = [],
          rads: number[] = [],
          n = 7,
          R0 = ctx.A.trunkRad * 0.42;
        const base = ctx.A.branches[0]!.pts[0]!;
        for (let i = 0; i <= n; i++) {
          const u = i / n,
            d = ctx.A.trunkRad * 0.5 + u * len;
          const side2 = new V3(-o.z, 0, o.x).multiplyScalar(
            Math.sin(u * 3.1) * 0.18,
          );
          const y =
            0.3 -
            u * 0.25 +
            Math.sin(u * Math.PI) * 0.12 -
            (u > 0.85 ? (u - 0.85) * 1.4 : 0);
          pts.push(
            o
              .clone()
              .multiplyScalar(d)
              .add(side2)
              .add(new V3(base.x, 0, base.z))
              .setY(y - 0.12),
          );
          rads.push(R0 * (1 - u * 0.75));
        }
        const anchor = pts[Math.floor(n * 0.55)]!.clone();
        anchor.y = 0.1;
        if (
          !freeOK(ctx, anchor, 0.9) ||
          !clearView(ctx, anchor.clone().setY(0.3), 4)
        )
          continue;
        const T = treeOf(ctx, side);
        T.branches.push({
          id: T.branches.length,
          level: 1,
          parent: 0,
          attachT: 0,
          pts,
          rads,
          length: len,
          children: [],
          seed: 77 + k,
          forkDepth: 0,
          leafy: false,
          t0: 0.05,
          t1: 0.3,
          isRoot: true,
        });
        return {
          anchor,
          radius: 0.95,
          text: (s) => `A root breaks the ground beside the ${s} tree.`,
        };
      }
      return null;
    },
  },
};

/** Where on the visible trunk a decoration sits. */
type TrunkBand = "eye" | "low" | "high";

function trunkKind(
  type: string,
  d: number,
  w: number,
  text: (side: string) => string,
  band?: TrunkBand,
): DiffKind {
  return {
    d,
    w: () => w,
    ok: (c) => c.A.trunkRad > 0.18 && c.visTrunk > 1.4,
    apply(ctx, side) {
      for (let k = 0; k < 16; k++) {
        const az = pickAz(ctx);
        let y: number;
        if (band === "eye")
          y = ctx.rng.range(1.0, Math.min(1.9, ctx.visTrunk - 0.2));
        else if (band === "low")
          y = ctx.rng.range(0.5, Math.min(1.5, ctx.visTrunk - 0.2));
        else if (band === "high")
          y = ctx.rng.range(
            Math.min(1.5, ctx.visTrunk * 0.5),
            Math.max(1.6, ctx.visTrunk - 0.4),
          );
        else y = ctx.rng.range(0.7, Math.max(0.9, ctx.visTrunk - 0.3));
        const sp = trunkSpot(ctx, y, az);
        if (!sp) continue;
        const size = type === "birdhouse" ? 0.8 : type === "snail" ? 0.7 : 0.75;
        const r = Math.max(0.5, size * ctx.S * 0.75);
        const c = sp.p.clone().addScaledVector(sp.n, 0.08);
        if (!freeOK(ctx, c, r) || !clearView(ctx, c, 3)) continue;
        const scale =
          ctx.S *
          (type === "birdhouse"
            ? 1.15
            : type === "snail"
              ? 0.95
              : type === "lichen"
                ? 1.25
                : 1.0) *
          (type === "knothole" || type === "burl"
            ? clamp(sp.r / 0.4, 0.75, 1.6)
            : 1);
        addDecor(ctx, side, {
          type,
          pos: sp.p.clone(),
          out: sp.n.clone(),
          up: sp.tg.clone(),
          scale,
          bark: ctx.spec.bark.color,
          barkTex: ctx.spec.bark.tex,
          variant:
            type === "birdhouse"
              ? ctx.rng.pick(["#7fa7c9", "#d9b45a", "#c96a5a", "#8fbf7a"])
              : type === "lichen"
                ? ctx.rng.pick(["#cdd68e", "#e0a356", "#d6d9c8"])
                : undefined,
          seed: ctx.rng.seed(),
          popT: ctx.rng.range(0.6, 0.9),
          sway: false,
        });
        return { anchor: c, radius: r, text };
      }
      return null;
    },
  };
}
interface PerchOptions {
  levels: readonly number[];
  minYN: number;
  minOut: number;
  maxOut: number;
  minHoriz?: number;
  scale: number;
  /** Raises the perch above the branch. */
  lift?: number;
  w?: (ctx: DiffCtx) => number;
  /** Colour or species of the animal. */
  pick?: (ctx: DiffCtx) => Variant;
  text: (side: string, variant?: Variant) => string;
}

const WINTER_BIRDS = ["robin", "cardinal", "blue tit", "magpie"];
function pickBird(ctx: DiffCtx): Variant {
  return ctx.rng.pick(
    ctx.season === "winter"
      ? BIRDS.filter((b) => WINTER_BIRDS.includes(b.name))
      : BIRDS,
  );
}
const birdName = (v?: Variant) =>
  v && typeof v === "object" && "name" in v ? v.name : "bird";

function perchKind(
  type: string,
  d: number,
  ok: (ctx: DiffCtx) => boolean,
  o: PerchOptions,
): DiffKind {
  return {
    d,
    w: o.w || (() => 1),
    ok,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: o.levels,
        tMin: 0.25,
        tMax: 0.85,
        minHoriz: o.minHoriz,
        minOut: o.minOut,
        maxOut: o.maxOut,
        minYN: o.minYN,
      }).slice(0, 80)) {
        const S = ctx.S * o.scale;
        const pos = s.p.clone();
        pos.y += s.r * 0.85 + (o.lift || 0);
        const r = Math.max(0.5, S * 1.0);
        const c = pos.clone();
        c.y += S * 0.45;
        if (!freeOK(ctx, c, r) || !clearView(ctx, c, 7)) continue;
        clearAround(ctx, c, 0.32 + S * 0.45);
        const variant = o.pick?.(ctx);
        addDecor(ctx, side, {
          type,
          pos,
          scale: S,
          out: faceViewer(ctx, outwardOf(ctx, pos), 1.0),
          variant,
          seed: ctx.rng.seed(),
          popT: ctx.rng.range(0.88, 0.96),
        });
        touchAround(ctx, s.b);
        return {
          anchor: c,
          radius: r,
          variant,
          text: (s2) => o.text(s2, variant),
        };
      }
      return null;
    },
  };
}
interface HangOptions {
  w?: (ctx: DiffCtx) => number;
  scale: number;
  text: (side: string) => string;
}

function hangKind(type: string, d: number, o: HangOptions): DiffKind {
  return {
    d,
    w: o.w || (() => 1),
    ok: (c) => c.T0.H > 4,
    apply(ctx, side) {
      for (const s of branchSpots(ctx, {
        levels: [1, 2],
        tMin: 0.45,
        tMax: 0.92,
        minHoriz: 0.5,
        minY: 2.0,
        minOut: 0.55,
        maxOut: 1.05,
      }).slice(0, 80)) {
        const pos = s.p.clone();
        pos.y -= s.r * 0.8;
        const S = ctx.S * o.scale,
          c = pos.clone();
        c.y -= 0.62 * S;
        const r = Math.max(0.5, 0.75 * S);
        if (!freeOK(ctx, c, r) || !clearView(ctx, c, 6)) continue;
        clearAround(ctx, c, 0.3 + S * 0.4);
        const night =
          ctx.mood === "night"
            ? 1
            : ctx.mood === "dusk"
              ? 0.6
              : ctx.mood === "savanna"
                ? 0.35
                : 0;
        addDecor(ctx, side, {
          type,
          pos,
          scale: S,
          night,
          variant:
            type === "lantern"
              ? ctx.rng.pick(["#d9483b", "#e8a23a", "#f2efe6"])
              : undefined,
          popT: ctx.rng.range(0.88, 0.95),
        });
        touchAround(ctx, s.b);
        return { anchor: c, radius: r, text: o.text };
      }
      return null;
    },
  };
}
interface GroundOptions {
  w?: (ctx: DiffCtx) => number;
  ok?: (ctx: DiffCtx) => boolean;
  /** Distance from the trunk's axis; negative puts it against the trunk. */
  dist: (ctx: DiffCtx) => number;
  scale: number;
  text: (side: string) => string;
}

function groundKind(type: string, d: number, o: GroundOptions): DiffKind {
  return {
    d,
    w: o.w || (() => 1),
    ok: (c) => (o.ok ? o.ok(c) : true),
    apply(ctx, side) {
      for (let k = 0; k < 16; k++) {
        const az = pickAz(ctx);
        let pos: THREE.Vector3,
          out = new V3(Math.sin(az), 0, Math.cos(az));
        const dist = o.dist(ctx);
        if (dist < 0) {
          const sp = trunkSpot(ctx, 0.02, az);
          if (!sp) continue;
          pos = sp.axis.clone().addScaledVector(sp.n, sp.r * 0.92);
          pos.y = 0;
          out = sp.n.clone().setY(0).normalize();
        } else {
          const base = ctx.A.branches[0]!.pts[0]!;
          pos = out
            .clone()
            .multiplyScalar(dist)
            .add(new V3(base.x, 0, base.z));
        }
        const S = ctx.S * o.scale,
          c = pos.clone();
        c.y = 0.2 * S;
        const r = Math.max(0.5, 0.55 * S);
        if (!freeOK(ctx, c, r) || !clearView(ctx, c, 4)) continue;
        addDecor(ctx, side, {
          type,
          pos,
          scale: S,
          out,
          variant:
            type === "door"
              ? ctx.rng.pick(["#2f6db5", "#b8322a", "#3f8a4a", "#d9a93a"])
              : undefined,
          seed: ctx.rng.seed(),
          popT: ctx.rng.range(0.55, 0.85),
          sway: false,
        });
        return { anchor: c, radius: r, text: o.text };
      }
      return null;
    },
  };
}
