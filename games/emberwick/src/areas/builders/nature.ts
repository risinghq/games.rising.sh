// ---- nature ----------------------------------------------------------------------------------------------------------------
import { R, TAU, pick, rnd, vary } from "../../core/shared.js";
import { cyl, sph } from "../../core/geometry/primitives.js";
import { WATER_Y } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { IVEG } from "../../vegetation/vegetation-types.js";
import type {
  EditorHandle,
  EditorPoint,
  EditorProps,
  EditorResolved,
} from "../types.js";
import { AP } from "../catalogue/prop-specs.js";
import { akind } from "../catalogue/kind.js";
import { q2 } from "../catalogue/ground.js";
import { aPlant } from "../catalogue/plants.js";

const TREE_KINDS = [
  "oak",
  "maple",
  "birch",
  "pine",
  "apple",
  "willow",
  "dead",
  "hawthorn",
  "gloam",
];
// shape picks one of the kind's own variant meshes (0 lets the object's name or place in the list decide)
const SHAPE = AP.int(0, 0, 6, { label: "shape" });
const shapeOf = (o: EditorResolved, kind: string) =>
  o.P.shape! ? (o.P.shape! - 1) % IVEG.kinds.get(kind)!.length : undefined;
akind("tree", {
  cat: "Nature",
  icon: "tree",
  desc: "A tree. Gloam trees are the cold black ones from the Gloamwood.",
  variants: TREE_KINDS,
  def: "oak",
  r: 1.6,
  sticky: true,
  scale: AP.num(1, 0.4, 2.5, 0.05),
  props: { shape: SHAPE },
  plant: (o: { variant: string }) => o.variant,
  build(h: EditorHandle, o: EditorResolved) {
    aPlant(h, o.variant, o.x, o.z, o.s, { ry: o.ry, v: shapeOf(o, o.variant) });
  },
});
akind("bush", {
  cat: "Nature",
  icon: "bush",
  desc: "A bush, a clipped hedge or a clump of gorse.",
  variants: ["bush", "hedge", "gorse"],
  def: "bush",
  r: 0.8,
  sticky: true,
  scale: AP.num(1, 0.4, 2.5, 0.05),
  props: { shape: SHAPE },
  plant: (o: { variant: string }) => o.variant,
  build(h: EditorHandle, o: EditorResolved) {
    aPlant(h, o.variant, o.x, o.z, o.s, { ry: o.ry, v: shapeOf(o, o.variant) });
  },
});
akind("rock", {
  cat: "Nature",
  icon: "rock",
  desc: "A rock. Scale it up for a boulder.",
  r: 0.6,
  sticky: true,
  scale: AP.num(1, 0.3, 6, 0.1),
  props: { shape: SHAPE },
  plant: () => "stone",
  build(h: EditorHandle, o: EditorResolved) {
    aPlant(h, "stone", o.x, o.z, o.s, {
      ry: o.ry,
      dy: -0.12 * o.s,
      v: shapeOf(o, "stone"),
    });
  },
});
akind("reeds", {
  cat: "Nature",
  icon: "reeds",
  desc: "A clump of reeds, for the water’s edge.",
  r: 0.6,
  sticky: true,
  scale: AP.num(1, 0.4, 2.5, 0.05),
  props: { shape: SHAPE },
  plant: () => "reeds",
  build(h: EditorHandle, o: EditorResolved) {
    aPlant(h, "reeds", o.x, o.z, o.s, { ry: o.ry, v: shapeOf(o, "reeds") });
  },
});
akind("mushrooms", {
  cat: "Nature",
  icon: "shroom",
  desc: "Glowing toadstools.",
  r: 0.5,
  sticky: true,
  scale: AP.num(1, 0.4, 3, 0.05),
  props: { shape: SHAPE },
  plant: () => "shrooms",
  build(h: EditorHandle, o: EditorResolved) {
    aPlant(h, "shrooms", o.x, o.z, o.s, { ry: o.ry, v: shapeOf(o, "shrooms") });
  },
});
const FLOWER_COLS: Record<string, number[]> = {
  mixed: [0xe8e2f4, 0xf2c94a, 0xd8433a, 0x9b6ad8, 0xf09ab8, 0xffffff],
  red: [0xd8433a, 0xc8302a],
  yellow: [0xf2c94a, 0xf0e070],
  white: [0xf4f0e8, 0xe8e2f4],
  purple: [0x9a5ab8, 0xb87ad0],
  blue: [0x5a7ad8, 0x7a9ae8],
  pink: [0xf09ab8, 0xe07aa0],
};
akind("flowers", {
  cat: "Nature",
  icon: "flower",
  desc: "A patch of wildflowers.",
  r: 1.2,
  sticky: true,
  rot: false,
  props: {
    color: AP.en("mixed", Object.keys(FLOWER_COLS), { label: "colours" }),
    radius: AP.num(1.5, 0.5, 8, 0.1),
    count: AP.int(24, 4, 120),
  },
  pickR: (P: EditorProps) => P.radius!,
  build(_h: EditorHandle, o: EditorResolved) {
    const pal = FLOWER_COLS[o.P.color!] || FLOWER_COLS.mixed,
      r = o.P.radius!;
    if (!pal) return;
    for (let i = 0; i < o.P.count!; i++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * r,
        x = o.x + Math.cos(a) * d,
        z = o.z + Math.sin(a) * d,
        y = terrainH(x, z),
        hh = q2(rnd(0.22, 0.4));
      cyl(x, y - 0.02, z, 0.008, 0.012, hh, 3, 0x4a7a34, 0, { sway: 0.5 });
      sph(x, y + hh, z, q2(rnd(0.045, 0.07)), vary(pick(pal), 0.06), 0, {
        det: 0,
        sway: 0.7,
        occ: 0,
      });
    }
  },
});
const GROVES: Record<string, string[]> = {
  mixed: ["oak", "maple", "birch", "oak", "pine"],
  oak: ["oak"],
  pine: ["pine"],
  birch: ["birch"],
  orchard: ["apple"],
  willow: ["willow"],
  gloam: ["gloam", "gloam", "dead"],
  dead: ["dead", "hawthorn"],
};
akind("grove", {
  cat: "Nature",
  icon: "grove",
  desc: "A whole stand of trees at once. Orchards come in rows.",
  variants: Object.keys(GROVES),
  def: "mixed",
  r: 6,
  sticky: false,
  rot: false,
  props: { radius: AP.num(10, 3, 40, 0.5), count: AP.int(12, 2, 80) },
  pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) {
    const r = o.P.radius!,
      n = o.P.count!,
      kinds = GROVES[o.variant],
      placed: EditorPoint[] = [];
    if (!kinds) return;
    if (o.variant === "orchard") {
      const step = 4.2,
        m = Math.max(1, Math.round(r / step));
      for (let i = -m; i <= m; i++)
        for (let j = -m; j <= m; j++) {
          if (placed.length >= n) break;
          const x = o.x + i * step + rnd(-0.3, 0.3),
            z = o.z + j * step + rnd(-0.3, 0.3);
          if (Math.hypot(x - o.x, z - o.z) > r) continue;
          placed.push([x, z]);
          aPlant(h, "apple", x, z, rnd(0.9, 1.15));
        }
      return;
    }
    for (let k = 0; k < n * 12 && placed.length < n; k++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * r,
        x = o.x + Math.cos(a) * d,
        z = o.z + Math.sin(a) * d;
      if (
        placed.some(([px, pz]: EditorPoint) => Math.hypot(px - x, pz - z) < 2.6)
      )
        continue;
      if (terrainH(x, z) < WATER_Y + 0.1) continue;
      placed.push([x, z]);
      aPlant(h, pick(kinds), x, z, rnd(0.85, 1.3));
    }
    if (o.variant === "mixed" || o.variant === "oak")
      for (let i = 0; i < Math.round(n / 3); i++) {
        const a = R() * TAU,
          d = Math.sqrt(R()) * r;
        aPlant(
          h,
          "bush",
          o.x + Math.cos(a) * d,
          o.z + Math.sin(a) * d,
          rnd(0.7, 1.1),
        );
      }
  },
});
