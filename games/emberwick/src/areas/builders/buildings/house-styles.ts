// ---- houses: styles and dimensions ------------------------------------------------------------
import { clamp } from "@/core/shared.js";
import { PAT } from "@/core/materials/pattern-ids-uniforms.js";
import type {
  EditorHouseStyle,
  EditorPoint,
  EditorProps,
} from "../../types.js";

export const HOUSE: Record<string, EditorHouseStyle> = {
  cottage: {
    size: [8, 6],
    ext: 0xebe1ca,
    extPat: PAT.PLASTER,
    int: 0xe2d6bc,
    intPat: PAT.PLASTER,
    timber: 0x5a3d26,
    plinth: 0x8b857a,
    roof: "thatch",
    roofC: 0xc4a052,
    door: 0x6a3a5a,
    shutters: true,
    flowers: true,
  },
  timber: {
    size: [9, 7],
    ext: 0xeadcbc,
    extPat: PAT.PLASTER,
    int: 0xd9c9a6,
    intPat: PAT.PLASTER,
    timber: 0x4a3020,
    plinth: 0x8b857a,
    roof: "tile",
    roofC: 0xb4553a,
    door: 0x6b3a24,
    shutters: true,
  },
  stone: {
    size: [8, 6.5],
    ext: 0x9a948a,
    extPat: PAT.STONE,
    int: 0xd8ccb0,
    intPat: PAT.PLASTER,
    timber: null,
    plinth: null,
    roof: "slate",
    roofC: 0x5d5f66,
    door: 0x3a4a5a,
  },
  brick: {
    size: [9, 7],
    ext: 0x9c4a34,
    extPat: PAT.BRICK,
    int: 0xe6d5b8,
    intPat: PAT.PLASTER,
    timber: null,
    plinth: 0x7a746c,
    roof: "tile",
    roofC: 0x8a3a2a,
    door: 0x2a4a3a,
    shutters: true,
  },
  barn: {
    size: [10, 8],
    ext: 0x8a3a2a,
    extPat: PAT.PLANK,
    int: 0x7a5a3a,
    intPat: PAT.PLANK,
    timber: null,
    plinth: null,
    roof: "slate",
    roofC: 0x5a4a3a,
    door: 0x4a2a1a,
  },
};

export const HOUSE_DISPLAY_NAME: Record<string, string> = {
  cottage: "Cottage",
  timber: "Timber house",
  stone: "Stone house",
  brick: "Brick house",
  barn: "Barn",
};

export const INSIDE_SUBTITLE: Record<string, string> = {
  home: "Home",
  shop: "Shop",
  tavern: "Tavern",
  empty: "Empty house",
};

export const HOUSE_MIN_WIDTH = 4;
export const HOUSE_MAX_WIDTH = 18;
export const HOUSE_MIN_DEPTH = 4;
export const HOUSE_MAX_DEPTH = 14;
// A second floor needs at least this much of both width and depth.
const TWO_FLOOR_MIN_SIDE = 6;

export function houseStyle(variant: string): EditorHouseStyle {
  const style = HOUSE[variant];
  if (!style) throw new Error(`Unknown house variant: ${variant}`);
  return style;
}

export function isBarn(variant: string): boolean {
  return variant === "barn";
}

export function houseDims(props: EditorProps, variant: string) {
  const size = props.size as EditorPoint;
  const width = clamp(size[0], HOUSE_MIN_WIDTH, HOUSE_MAX_WIDTH);
  const depth = clamp(size[1], HOUSE_MIN_DEPTH, HOUSE_MAX_DEPTH);
  const roomForTwoFloors =
    depth >= TWO_FLOOR_MIN_SIDE && width >= TWO_FLOOR_MIN_SIDE;
  const floors =
    props.floors! >= 2 && roomForTwoFloors && !isBarn(variant) ? 2 : 1;
  return { W: width, D: depth, floors };
}

const WINDOW_END_MARGIN = 1.2;
const WINDOW_SPACING = 2.6;
// A window this close to a door or another avoided spot is dropped.
const WINDOW_CLEARANCE = 1.45;

// Evenly spaced window centres along a wall of `length`, centred on 0 and rounded to 0.1.
export function windowPositions(length: number, avoid: number[]): number[] {
  const count = Math.max(
    1,
    Math.floor((length - WINDOW_END_MARGIN) / WINDOW_SPACING),
  );
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const x =
      Math.round((-length / 2 + ((i + 0.5) * length) / count) * 10) / 10;
    if (!avoid.some((spot) => Math.abs(spot - x) < WINDOW_CLEARANCE))
      positions.push(x);
  }
  return positions;
}
