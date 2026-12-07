// ---- houses: the editor kind -------------------------------------------------------------------
import { addPad } from "@/core/terrain/pads.js";
import type {
  EditorHandle,
  EditorPoint,
  EditorProps,
  EditorResolved,
} from "../../types.js";
import { AP } from "../../catalogue/prop-specs.js";
import { akind } from "../../catalogue/kind.js";
import { fmtc } from "../../catalogue/colors.js";
import { clearVeg, levelAt, obbTest, rangeAt } from "../../catalogue/ground.js";
import { boundsAround } from "../../catalogue/bounds.js";
import {
  HOUSE,
  houseStyle,
  HOUSE_MAX_DEPTH,
  HOUSE_MAX_WIDTH,
  HOUSE_MIN_DEPTH,
  HOUSE_MIN_WIDTH,
  houseDims,
  isBarn,
} from "./house-styles.js";
import { buildHouse } from "./house-shell.js";

// A levelled house gets a pad this far beyond its walls: flat for the margin, then sloping.
const PAD_FLAT_MARGIN = 1.2;
const PAD_SLOPE_MARGIN = 3.5;
// Unlevelled houses sit on the highest ground, snapped to 1/20 m, over a foundation.
const GROUND_STEPS_PER_METRE = 20;
const FOUNDATION_EXTRA_DEPTH = 0.6;
// Vegetation is cleared this far outside the walls, and the ground bounds reach further.
const VEGETATION_CLEARANCE = 1.4;
const GROUND_BOUNDS_MARGIN = 5;

function prepareHouseGround(
  handle: EditorHandle,
  placed: EditorResolved,
): void {
  const { W: width, D: depth } = houseDims(placed.P, placed.variant);
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const { x, z, ry } = placed;

  if (placed.P.level! === "yes") {
    handle.y0 = levelAt(x, z, ry, halfWidth, halfDepth);
    handle.pads.push(
      addPad({
        x,
        z,
        ry,
        hx: halfWidth,
        hz: halfDepth,
        m: PAD_FLAT_MARGIN,
        f: PAD_SLOPE_MARGIN,
        y: handle.y0,
      }),
    );
  } else {
    const [lowest, highest] = rangeAt(x, z, ry, halfWidth, halfDepth);
    handle.y0 =
      Math.round(highest * GROUND_STEPS_PER_METRE) / GROUND_STEPS_PER_METRE;
    handle.found = highest - lowest + FOUNDATION_EXTRA_DEPTH;
  }
  clearVeg(
    handle,
    obbTest(
      x,
      z,
      ry,
      halfWidth + VEGETATION_CLEARANCE,
      halfDepth + VEGETATION_CLEARANCE,
    ),
  );
  handle.gb = boundsAround(
    x,
    z,
    Math.hypot(width, depth) / 2 + GROUND_BOUNDS_MARGIN,
  );
}

function houseStyleSize(variant: string): number[] {
  return houseStyle(variant).size.slice();
}

akind("house", {
  cat: "Buildings",
  icon: "house",
  desc: "A house you can walk into. The door is on its south side: turn it to face the way you want.",
  variants: Object.keys(HOUSE),
  def: "cottage",
  named: true,
  r: 4,
  order: 0,
  props: {
    title: AP.str({ label: "subtitle" }),
    size: AP.size(
      houseStyleSize,
      [HOUSE_MIN_WIDTH, HOUSE_MIN_DEPTH],
      [HOUSE_MAX_WIDTH, HOUSE_MAX_DEPTH],
    ),
    floors: AP.int(1, 1, 2),
    roof: AP.en(
      (variant: string) => houseStyle(variant).roof,
      ["thatch", "tile", "slate", "hip"],
    ),
    wall: AP.col((variant: string) => fmtc(houseStyle(variant).ext), {
      label: "walls",
    }),
    roofcolor: AP.col((variant: string) => fmtc(houseStyle(variant).roofC), {
      label: "roof colour",
    }),
    door: AP.col((variant: string) => fmtc(houseStyle(variant).door)),
    inside: AP.en("home", ["home", "shop", "tavern", "empty"]),
    hearth: AP.en(
      (variant: string) => (isBarn(variant) ? "none" : "lit"),
      ["lit", "unlit", "none"],
    ),
    level: AP.en("yes", ["yes", "no"], { label: "level the ground" }),
  },
  pickR: (props: EditorProps) => {
    const size = props.size as EditorPoint;
    return Math.hypot(size[0], size[1]) / 2;
  },
  ground: prepareHouseGround,
  build: buildHouse,
});
