import {
  addDecor,
  branchSpots,
  clearAround,
  clearView,
  faceViewer,
  freeOK,
  frontOK,
  outwardOf,
  relX,
  relZ,
  touchAround,
} from "../placement.js";
import { V3 } from "../../util.js";
import type { DiffCtx, DiffKind } from "../types.js";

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

export const HANGING_KINDS: Record<string, DiffKind> = {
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
};
