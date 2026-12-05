// ---- market stall, well and tent ---------------------------------------------------------------
import type * as THREE from "three";
import type { CoreVec3 } from "@/core/shared.js";
import { shade } from "@/core/shared.js";
import { PAT } from "@/core/materials/pattern_ids_uniforms.js";
import { B } from "@/core/geometry/builder.js";
import { box, cyl, tris } from "@/core/geometry/primitives.js";
import { colBox } from "@/core/physics.js";
import { WOOD } from "@/props/context.js";
import { marketStall, well } from "@/props/outdoor.js";
import type { EditorHandle, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop_specs.js";
import { akind } from "../../catalogue/kind.js";
import { hexc } from "../../catalogue/colors.js";
import { inF } from "../../catalogue/ground.js";
import { rectWorld } from "../props.js";

const STALL_WIDTH = 2.8;
const STALL_DEPTH = 1.6;

akind("stall", {
  cat: "Buildings",
  icon: "stall",
  label: "Market stall",
  desc: "A striped market stall with goods on the counter.",
  r: 1.6,
  order: 0,
  clearGrass: 1.8,
  props: {
    cloth: AP.col("#b83a30"),
    goods: AP.en("produce", ["produce", "cloth", "pots", "none"]),
  },
  build(handle: EditorHandle, placed: EditorResolved) {
    const goods = placed.P.goods! === "none" ? "empty" : placed.P.goods!;
    inF(placed, () =>
      marketStall(0, 0, 0, { cloth: hexc(placed.P.cloth!), goods }),
    );
    handle.fp = rectWorld(placed, STALL_WIDTH, STALL_DEPTH);
  },
});

akind("well", {
  cat: "Buildings",
  icon: "well",
  desc: "A stone well with a little roof.",
  r: 1.2,
  order: 0,
  clearGrass: 1.6,
  build(_handle: EditorHandle, placed: EditorResolved) {
    inF(placed, () => well(0, 0));
  },
});

const TENT_WIDTH = 2.6;
const TENT_DEPTH = 3.2;
const TENT_RIDGE_HEIGHT = 1.9;
const TENT_FLAP_SHADE = 0.85;
const TENT_DOOR_FLAP_SHADE = 0.95;
const TENT_SHADED_SIDE = 0.9;
const TENT_POLE_OVERHANG = 0.05;
const TENT_POLE_EXTRA_HEIGHT = 0.25;
const TENT_FLOOR_INSET = 0.2;

// A triangle visible from both sides.
function doubleSidedTriangle(
  a: CoreVec3,
  b: CoreVec3,
  c: CoreVec3,
  color: THREE.ColorRepresentation,
): void {
  tris([...a, ...b, ...c], color, PAT.NOISE);
  tris([...a, ...c, ...b], color, PAT.NOISE);
}

// Two canvas slopes meeting at a ridge, with gable flaps and a ground sheet.
function buildTent(color: number): void {
  const width = TENT_WIDTH;
  const depth = TENT_DEPTH;
  const ridge = TENT_RIDGE_HEIGHT;
  const halfWidth = width / 2;
  const slopeAngle = Math.atan2(ridge, halfWidth);
  const slopeLength = Math.hypot(ridge, halfWidth);

  for (const side of [-1, 1]) {
    B.push((side * halfWidth) / 2, ridge / 2, 0, 0, 0, -side * slopeAngle);
    const canvas = side < 0 ? color : shade(color, TENT_SHADED_SIDE);
    box(0, -0.02, 0, slopeLength + 0.08, 0.04, depth, canvas, PAT.NOISE);
    B.pop();
  }

  const backWall = shade(color, TENT_FLAP_SHADE);
  doubleSidedTriangle(
    [-halfWidth, 0, -depth / 2],
    [halfWidth, 0, -depth / 2],
    [0, ridge, -depth / 2],
    backWall,
  );
  for (const side of [-1, 1]) {
    tris(
      [
        side * halfWidth,
        0,
        depth / 2,
        side * 0.18,
        ridge * 0.86,
        depth / 2 + 0.06,
        side * 0.5,
        0,
        depth / 2 + 0.5,
      ],
      shade(color, TENT_DOOR_FLAP_SHADE),
      PAT.NOISE,
    );
  }
  for (const poleZ of [
    -depth / 2 - TENT_POLE_OVERHANG,
    depth / 2 + TENT_POLE_OVERHANG,
  ]) {
    cyl(
      0,
      0,
      poleZ,
      0.035,
      0.04,
      ridge + TENT_POLE_EXTRA_HEIGHT,
      5,
      WOOD.dark,
      PAT.BARK,
    );
  }
  box(
    0,
    0.0,
    0,
    width - TENT_FLOOR_INSET,
    0.02,
    depth - TENT_FLOOR_INSET,
    0x6a5a3a,
    PAT.RUG,
    {
      uv: 2,
      occ: 0,
    },
  );
  colBox(0, 0, width, depth, 0, ridge);
}

akind("tent", {
  cat: "Buildings",
  icon: "tent",
  desc: "A canvas tent on poles.",
  r: 1.8,
  order: 0,
  clearGrass: 1.8,
  props: { color: AP.col("#d8ccb0") },
  build(handle: EditorHandle, placed: EditorResolved) {
    inF(placed, () => buildTent(hexc(placed.P.color!)));
    handle.fp = rectWorld(placed, TENT_WIDTH, TENT_DEPTH);
  },
});
