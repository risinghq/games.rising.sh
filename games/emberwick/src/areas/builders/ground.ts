// ---- ground ---------------------------------------------------------------------------------------------------------------
import { PI, lerp, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { box } from "../../core/geometry/primitives.js";
import { WATER_Y, addColW } from "../../core/physics.js";
import { segDist } from "../../core/terrain/natural-height.js";
import { addPad } from "../../core/terrain/pads.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import type { GeomVec2 } from "../../props/context.js";
import { fence } from "../../props/outdoor.js";
import { addPath } from "../../world/ground.js";
import type {
  EditorHandle,
  EditorPoint,
  EditorProps,
  EditorResolved,
} from "../types.js";
import { AP } from "../catalogue/prop-specs.js";
import { akind } from "../catalogue/kind.js";
import { hexc } from "../catalogue/colors.js";
import { clearVeg, levelAt, obbTest, q2 } from "../catalogue/ground.js";
import { boundsAround, boundsPts } from "../catalogue/bounds.js";
import { aPlant } from "../catalogue/plants.js";
import { rectWorld } from "./props.js";

function areaStoneWall(pts: EditorPoint[], height: number, c: number) {
  // a dry-stone wall that follows the ground (world coordinates, into the current batch)
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]!,
      [x1, z1] = pts[i + 1]!,
      L = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0);
    if (L < 0.05) continue;
    const n = Math.max(1, Math.round(L / 0.55));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n,
        x = lerp(x0, x1, t),
        z = lerp(z0, z1, t),
        y = terrainH(x, z);
      for (let r = 0; r < 3; r++)
        box(
          x + rnd(-0.06, 0.06),
          y - 0.08 + (r * height) / 3,
          z + rnd(-0.06, 0.06),
          q2(rnd(0.42, 0.66)),
          q2((height / 3) * rnd(0.85, 1.1)),
          q2(rnd(0.42, 0.55)),
          vary(c, 0.12),
          PAT.STONE,
          { ry: a + rnd(-0.12, 0.12) },
        );
    }
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      yc = terrainH(cx, cz);
    addColW(
      cx,
      cz,
      L / 2,
      0.3,
      (x1 - x0) / L,
      (z1 - z0) / L,
      yc - 1,
      yc + height + 0.2,
    );
  }
}
const mpts = (_h: EditorHandle, o: EditorResolved): EditorPoint[] => o.pts!;
akind("path", {
  cat: "Ground",
  icon: "path",
  desc: "A worn earth path — click along its course, then press Enter.",
  multi: true,
  r: 1,
  rot: false,
  order: 0,
  props: { width: AP.num(2.4, 0.8, 8, 0.1) },
  ground(h: EditorHandle, o: EditorResolved) {
    const pts = o.pts!;
    addPath(
      o.P.width!,
      pts.map(([x, z]): GeomVec2 => [x, z]),
    );
    const w = o.P.width! / 2 + 0.6;
    clearVeg(h, (x: number, z: number, r: number) => {
      for (let i = 0; i < pts.length - 1; i++)
        if (segDist(x, z, pts[i]!, pts[i + 1]!) < w + r) return true;
      return false;
    });
    h.gb = boundsPts(pts, o.P.width! / 2 + 2.5);
  },
});
akind("fence", {
  cat: "Ground",
  icon: "fence",
  desc: "A picket fence — click post by post, then press Enter.",
  multi: true,
  r: 0.5,
  rot: false,
  sticky: false,
  props: { color: AP.col("#8a6a48"), height: AP.num(0.9, 0.5, 2, 0.05) },
  build(h: EditorHandle, o: EditorResolved) {
    fence(mpts(h, o), { c: hexc(o.P.color!), h: o.P.height!, ground: true });
  },
});
akind("wall", {
  cat: "Ground",
  icon: "wall",
  label: "Stone wall",
  desc: "A dry-stone field wall — click along it, then press Enter.",
  multi: true,
  r: 0.5,
  rot: false,
  props: { height: AP.num(0.85, 0.4, 2, 0.05), color: AP.col("#9a948a") },
  build(h: EditorHandle, o: EditorResolved) {
    areaStoneWall(mpts(h, o), o.P.height!, hexc(o.P.color!));
  },
});
akind("hedgerow", {
  cat: "Ground",
  icon: "hedge",
  desc: "A line of hedge — click along it, then press Enter.",
  multi: true,
  r: 0.8,
  rot: false,
  build(h: EditorHandle, o: EditorResolved) {
    const pts = o.pts!;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i]!,
        [x1, z1] = pts[i + 1]!,
        L = Math.hypot(x1 - x0, z1 - z0),
        a = Math.atan2(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(L / 1.25));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        aPlant(
          h,
          "hedge",
          lerp(x0, x1, t) + rnd(-0.12, 0.12),
          lerp(z0, z1, t) + rnd(-0.12, 0.12),
          rnd(0.85, 1.1),
          { ry: a + PI / 2 + rnd(-0.25, 0.25) },
        );
      }
    }
  },
});
akind("flatten", {
  cat: "Ground",
  icon: "flatten",
  label: "Level ground",
  desc: "Levels a patch of ground, and can raise or sink it.",
  r: 3,
  order: 0,
  props: {
    size: AP.size([10, 8], [2, 2], [60, 60]),
    raise: AP.num(0, -6, 6, 0.1),
    soft: AP.num(4, 1, 16, 0.5, { label: "edge" }),
  },
  pickR: (P: EditorProps) => {
    const size = P.size as EditorPoint;
    return Math.hypot(size[0], size[1]) / 2;
  },
  ground(h: EditorHandle, o: EditorResolved) {
    const [W, D] = o.P.size as EditorPoint,
      y = levelAt(o.x, o.z, o.ry, W / 2, D / 2) + o.P.raise!;
    h.pads.push(
      addPad({
        x: o.x,
        z: o.z,
        ry: o.ry,
        hx: W / 2,
        hz: D / 2,
        m: 0,
        f: o.P.soft!,
        y,
      }),
    );
    clearVeg(
      h,
      obbTest(o.x, o.z, o.ry, W / 2 + o.P.soft! * 0.4, D / 2 + o.P.soft! * 0.4),
    );
    h.gb = boundsAround(o.x, o.z, Math.hypot(W, D) / 2 + o.P.soft! + 1);
    h.fp = rectWorld(o, W, D);
  },
});
akind("pond", {
  cat: "Ground",
  icon: "water",
  desc: "Sinks the ground below the water line to make a pond.",
  r: 3,
  rot: false,
  order: 0,
  props: { radius: AP.num(6, 2, 30, 0.5), depth: AP.num(1, 0.3, 3, 0.1) },
  pickR: (P: EditorProps) => P.radius!,
  ground(h: EditorHandle, o: EditorResolved) {
    const r = o.P.radius!;
    h.pads.push(
      addPad({
        x: o.x,
        z: o.z,
        m: r * 0.55,
        f: r * 0.75,
        y: WATER_Y - o.P.depth!,
      }),
    );
    clearVeg(
      h,
      (x: number, z: number, rr: number) =>
        Math.hypot(x - o.x, z - o.z) < r * 1.05 + rr,
    );
    h.gb = boundsAround(o.x, o.z, r * 1.35 + 1);
  },
});
akind("clear", {
  cat: "Ground",
  icon: "clear",
  label: "Clear trees",
  desc: "Takes away the valley’s own trees, bushes and rocks in a circle, to make room.",
  r: 3,
  rot: false,
  order: 0,
  props: { radius: AP.num(6, 1, 40, 0.5) },
  pickR: (P: EditorProps) => P.radius!,
  ground(h: EditorHandle, o: EditorResolved) {
    const r = o.P.radius!;
    clearVeg(
      h,
      (x: number, z: number, rr: number) =>
        Math.hypot(x - o.x, z - o.z) < r + rr * 0.5,
    );
  },
});
