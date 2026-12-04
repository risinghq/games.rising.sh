import {
  addDecor,
  clearView,
  freeOK,
  pickAz,
  trunkSpot,
} from "../placement.js";
import { clamp } from "../../util.js";
import type { DiffKind } from "../types.js";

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

export const TRUNK_KINDS: Record<string, DiffKind> = {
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
};
