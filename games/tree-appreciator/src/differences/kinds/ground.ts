import type * as THREE from "three";
import {
  addDecor,
  clearView,
  freeOK,
  pickAz,
  treeOf,
  trunkSpot,
} from "../placement.js";
import { V3 } from "../../util.js";
import type { DiffCtx, DiffKind } from "../types.js";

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

export const GROUND_KINDS: Record<string, DiffKind> = {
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
