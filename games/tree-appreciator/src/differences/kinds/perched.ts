import { BIRDS } from "../../data/index.js";
import {
  addDecor,
  branchSpots,
  clearAround,
  clearView,
  faceViewer,
  freeOK,
  frontOK,
  outOf,
  outwardOf,
  pickAz,
  touchAround,
} from "../placement.js";
import { sampleSpine } from "../../skeleton/index.js";
import { V3 } from "../../util.js";
import type { DiffCtx, DiffKind, Variant } from "../types.js";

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

export const PERCHED_KINDS: Record<string, DiffKind> = {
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
};
