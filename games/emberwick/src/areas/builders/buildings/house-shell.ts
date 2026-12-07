// ---- houses: walls, roof, openings, stairs and the build entry point ---------------------------
import { DEG } from "@/core/shared.js";
import { PAT } from "@/core/materials/pattern-ids-uniforms.js";
import { SMOKES } from "@/props/context.js";
import { wallLantern } from "@/props/lights-plants.js";
import type {
  Building,
  GeomChimney,
  GeomOpening,
  GeomRectSpec,
  GeomRoof,
  GeomStair,
  GeomWallSide,
} from "@/core/geometry/building-state.js";
import { buildRect } from "@/build/rectangular/plan.js";
import { dr, wn } from "@/village/state.js";
import type {
  EditorHandle,
  EditorHouseStyle,
  EditorResolved,
} from "../../types.js";
import { hexc } from "../../catalogue/colors.js";
import {
  houseStyle,
  HOUSE_DISPLAY_NAME,
  INSIDE_SUBTITLE,
  houseDims,
  isBarn,
  windowPositions,
} from "./house-styles.js";
import type { HouseFurnishContext } from "./house-furnish.js";
import { furnishHouse } from "./house-furnish.js";

const HOUSE_DEFAULT_WALL_THICKNESS = 0.3;
const BARN_WALL_THICKNESS = 0.25;
const FIRST_FLOOR_HEIGHT = 0.2;
const BARN_FLOOR_HEIGHT = 0.12;
const UPPER_FLOOR_HEIGHT = 3.1;
const WALL_TOP_ONE_FLOOR = 3.0;
const WALL_TOP_TWO_FLOORS = 5.8;
const WALL_TOP_BARN = 4.0;
const DEFAULT_TRIM_COLOR = 0x4a3020;
const WINDOW_SILL_COLOR = 0x6e4a2e;
const PLINTH_HEIGHT = 0.55;
const BARN_FLOOR_COLOR = 0x8a7a5a;

interface HouseDimensions {
  width: number;
  depth: number;
  floors: number;
  isBarn: boolean;
  wallThickness: number;
}

const HIP_PITCH = 30;
const HIP_OVERHANG = 0.5;
const THATCH_PITCH = 46;
const SLATE_PITCH = 40;
const TILE_PITCH = 38;
const THATCH_OVERHANG = 0.7;
const GABLE_OVERHANG = 0.55;
// Narrower roofs than this have no room for a gable window.
const GABLE_WINDOW_MIN_SPAN = 8;

const ROOF_PITCH: Record<string, number> = {
  thatch: THATCH_PITCH,
  slate: SLATE_PITCH,
};
const ROOF_PATTERN: Record<string, number> = {
  thatch: PAT.THATCH,
  slate: PAT.SLATE,
};

// The roof, and how far its ridge rises above the walls.
function houseRoof(
  roofType: string,
  roofColor: number,
  style: EditorHouseStyle,
  dims: HouseDimensions,
  wallColor: number,
): { roof: GeomRoof; rise: number } {
  const { width, depth, floors, isBarn } = dims;

  if (roofType === "hip") {
    const roof: GeomRoof = {
      type: "hip",
      pitch: HIP_PITCH,
      oh: HIP_OVERHANG,
      c: roofColor,
      pat: PAT.TILE,
    };
    const rise =
      (Math.min(width, depth) / 2 + HIP_OVERHANG) * Math.tan(HIP_PITCH * DEG);
    return { roof, rise };
  }

  // The ridge runs along the longer side.
  const axis = width >= depth ? "x" : "z";
  const span = axis === "x" ? depth : width;
  const ridgeLength = axis === "x" ? width : depth;
  const thatched = roofType === "thatch";
  const pitch = ROOF_PITCH[roofType] ?? TILE_PITCH;
  const roof: GeomRoof = {
    type: thatched ? "thatch" : "gable",
    axis,
    pitch,
    oh: thatched ? THATCH_OVERHANG : GABLE_OVERHANG,
    c: roofColor,
    pat: ROOF_PATTERN[roofType] ?? PAT.TILE,
    timber: style.timber ?? undefined,
    gableWindow:
      floors === 1 &&
      ridgeLength >= GABLE_WINDOW_MIN_SPAN &&
      !thatched &&
      !isBarn,
  };
  if (isBarn) {
    roof.gableColor = wallColor;
    roof.gablePat = PAT.PLANK;
  }
  return { roof, rise: (span / 2) * Math.tan(pitch * DEG) };
}

const BARN_DOOR_MAX_WIDTH = 3.6;
const BARN_DOOR_SIDE_MARGIN = 2.4;
const BARN_DOOR_HEIGHT = 3.2;
const BARN_WINDOW_OFFSET = 1.2;
const BARN_WINDOW = { w: 0.8, b: 1.8, h: 0.8 };

// Doors and windows need a wall wide enough to keep clear of the corner.
const DOOR_OFFSET_MIN_WIDTH = 6;
// The door sits this many tenths of a metre left of centre for each metre of width.
const DOOR_OFFSET_TENTHS_PER_WIDTH = 1.7;
const FRONT_DOOR_WIDTH = 1.1;
const SIDE_WINDOW_WIDTH = 0.9;
const UPPER_WINDOW = { w: 0.9, h: 1.1, b: 0.9 };

// Where the front door sits on the south wall, as a distance from the centre.
function frontDoorOffset(dims: HouseDimensions): number {
  if (dims.isBarn || dims.width < DOOR_OFFSET_MIN_WIDTH) return 0;
  return -Math.round(dims.width * DOOR_OFFSET_TENTHS_PER_WIDTH) / 10;
}

type HouseOpenings = Record<"S" | "N" | "E" | "W", [number, GeomOpening][]>;

function barnOpenings(dims: HouseDimensions): HouseOpenings {
  const gateWidth = Math.min(
    BARN_DOOR_MAX_WIDTH,
    dims.width - BARN_DOOR_SIDE_MARGIN,
  );
  return {
    S: [[0, { type: "open", x: 0, w: gateWidth, b: 0, h: BARN_DOOR_HEIGHT }]],
    N: [],
    E: [[0, wn(BARN_WINDOW_OFFSET, BARN_WINDOW)]],
    W: [[0, wn(-BARN_WINDOW_OFFSET, BARN_WINDOW)]],
  };
}

// The door is always on the house's own south wall; turn the house to face it elsewhere.
function homeOpenings(
  style: EditorHouseStyle,
  dims: HouseDimensions,
  doorColor: number,
  doorOffset: number,
  hearth: string,
): HouseOpenings {
  const { width, depth, floors, wallThickness } = dims;
  const open: HouseOpenings = { S: [], N: [], E: [], W: [] };
  const shutters = style.shutters ? { shutters: doorColor } : {};
  const sideWallLength = depth - 2 * wallThickness;

  open.S.push([0, dr(doorOffset, FRONT_DOOR_WIDTH, { color: doorColor })]);
  for (const x of windowPositions(width, [doorOffset])) {
    open.S.push([0, wn(x, { ...shutters, flowers: !!style.flowers })]);
  }
  for (const x of windowPositions(width, [])) open.N.push([0, wn(x, shutters)]);
  for (const x of windowPositions(sideWallLength, [])) {
    open.E.push([0, wn(x, { w: SIDE_WINDOW_WIDTH, ...shutters })]);
    if (hearth === "none")
      open.W.push([0, wn(x, { w: SIDE_WINDOW_WIDTH, ...shutters })]);
  }

  if (floors === 2) {
    for (const side of ["S", "N"] as const) {
      for (const x of windowPositions(width, [])) {
        const flowers = side === "S" && !!style.flowers;
        open[side].push([1, wn(x, { ...UPPER_WINDOW, ...shutters, flowers })]);
      }
    }
    for (const x of windowPositions(sideWallLength, [])) {
      open.W.push([1, wn(x, { ...UPPER_WINDOW, ...shutters })]);
    }
  }
  return open;
}

const STAIR_WALL_GAP = 0.62;
const STAIR_WIDTH = 1.1;
const STAIR_LENGTH = 3.6;
const STAIR_RAIL_GAP = 0.68;
const STAIR_RAIL_NORTH = -1.85;
const STAIR_RAIL_SOUTH = 1.6;

// Stairs up the east wall.
function houseStairs(stairX: number, eastWallX: number): GeomStair[] {
  const railX = stairX - STAIR_RAIL_GAP;
  return [
    {
      from: 0,
      x: stairX,
      z: 0,
      ry: 0,
      w: STAIR_WIDTH,
      len: STAIR_LENGTH,
      open: "L",
      rails: [
        [railX, STAIR_RAIL_NORTH, railX, STAIR_RAIL_SOUTH],
        [railX, STAIR_RAIL_NORTH, eastWallX, STAIR_RAIL_NORTH],
      ],
    },
  ];
}

const CHIMNEY_INSET = 0.45;
const CHIMNEY_BELOW_WALL_TOP = 0.5;
const CHIMNEY_ABOVE_RIDGE = 0.55;
const CHIMNEY_WIDTH = 0.8;
const CHIMNEY_DEPTH = 1.0;

function houseChimney(
  width: number,
  wallTop: number,
  roofRise: number,
): GeomChimney {
  return {
    x: -width / 2 + CHIMNEY_INSET,
    z: 0,
    from: wallTop - CHIMNEY_BELOW_WALL_TOP,
    top: wallTop + roofRise + CHIMNEY_ABOVE_RIDGE,
    w: CHIMNEY_WIDTH,
    d: CHIMNEY_DEPTH,
  };
}

const DOOR_LANTERN_HEIGHT = 1.95;
const DOOR_LANTERN_INTENSITY = 4.5;
const DOOR_LANTERN_SIDE_GAP = 1.0;
const DOOR_LANTERN_EDGE_MARGIN = 0.5;

// The lantern hangs beside the front door, on whichever side has room.
function frontDoorLantern(width: number, doorOffset: number): void {
  const right = doorOffset + DOOR_LANTERN_SIDE_GAP;
  const fitsOnRight = right < width / 2 - DOOR_LANTERN_EDGE_MARGIN;
  const x = fitsOnRight ? right : doorOffset - DOOR_LANTERN_SIDE_GAP;
  wallLantern(x, DOOR_LANTERN_HEIGHT, 0.15, 0, { int: DOOR_LANTERN_INTENSITY });
}

const AREA_DEFAULT_FOUNDATION_DEPTH = 0.6;

export function buildHouse(handle: EditorHandle, placed: EditorResolved) {
  const props = placed.P;
  const variant = placed.variant;
  const style = houseStyle(variant);
  const { W: width, D: depth, floors } = houseDims(props, variant);
  const barn = isBarn(variant);
  const wallThickness = barn
    ? BARN_WALL_THICKNESS
    : HOUSE_DEFAULT_WALL_THICKNESS;
  const dims: HouseDimensions = {
    width,
    depth,
    floors,
    isBarn: barn,
    wallThickness,
  };

  const innerHalfWidth = width / 2 - wallThickness;
  const innerHalfDepth = depth / 2 - wallThickness;
  const twoFloors = floors === 2;
  const levels = twoFloors
    ? [FIRST_FLOOR_HEIGHT, UPPER_FLOOR_HEIGHT]
    : [barn ? BARN_FLOOR_HEIGHT : FIRST_FLOOR_HEIGHT];
  const wallTop = twoFloors
    ? WALL_TOP_TWO_FLOORS
    : barn
      ? WALL_TOP_BARN
      : WALL_TOP_ONE_FLOOR;

  const wallColor = props.wall! ? hexc(props.wall!) : style.ext;
  const roofColor = props.roofcolor! ? hexc(props.roofcolor!) : style.roofC;
  const doorColor = props.door! ? hexc(props.door!) : style.door;
  const hearth = barn ? "none" : props.hearth!;

  const wallStyle = {
    ext: wallColor,
    extPat: style.extPat,
    int: style.int,
    intPat: style.intPat,
    timber: style.timber ?? undefined,
    plinth: style.plinth ? { h: PLINTH_HEIGHT, c: style.plinth } : undefined,
    trim: style.timber ?? DEFAULT_TRIM_COLOR,
    sill: WINDOW_SILL_COLOR,
  };
  const { roof, rise } = houseRoof(
    props.roof! || style.roof,
    roofColor,
    style,
    dims,
    wallColor,
  );
  const doorOffset = frontDoorOffset(dims);
  const open = barn
    ? barnOpenings(dims)
    : homeOpenings(style, dims, doorColor, doorOffset, hearth);

  const stairX = innerHalfWidth - STAIR_WALL_GAP;
  const hearthLabel = placed.name
    ? `the hearth of ${placed.name}`
    : "the hearth";
  const furnishing: HouseFurnishContext = {
    handle,
    props,
    variant,
    innerHalfWidth,
    innerHalfDepth,
    floors,
    levels,
    wallTop,
    hearth,
    hearthLabel,
    stairX,
    fire: null,
  };

  const spec: GeomRectSpec = {
    id: handle.fid,
    name: placed.name || HOUSE_DISPLAY_NAME[variant] || "House",
    sub:
      props.title! ||
      (barn ? "Barn" : INSIDE_SUBTITLE[props.inside! || "home"]),
    x: placed.x,
    z: placed.z,
    rot: placed.rot,
    y: handle.y0,
    noPad: true,
    foundDepth: handle.found ?? AREA_DEFAULT_FOUNDATION_DEPTH,
    w: width,
    d: depth,
    t: wallThickness,
    levels,
    wallTop,
    floorNames: twoFloors
      ? ["Downstairs", "Upstairs"]
      : [barn ? "Barn" : "Inside"],
    mapColor: roofColor,
    openAir: barn,
    style: wallStyle,
    open,
    roof,
    stairs: twoFloors ? houseStairs(stairX, innerHalfWidth) : [],
    chimneys: hearth !== "none" ? [houseChimney(width, wallTop, rise)] : [],
    floorC: barn ? BARN_FLOOR_COLOR : undefined,
    floorPat: barn ? PAT.STRAW : undefined,
    onWall: (
      _building: Building,
      side: GeomWallSide | number,
      floor: number,
    ) => {
      if (side === "S" && floor === 0 && !barn)
        frontDoorLantern(width, doorOffset);
    },
    furnish: (building: Building, floor: number) =>
      furnishHouse(building, floor, furnishing),
  };

  const firstNewSmoke = SMOKES.length;
  const building = buildRect(spec);
  for (const smoke of SMOKES.slice(firstNewSmoke)) {
    smoke.when = () => !!(furnishing.fire && furnishing.fire.lit);
  }
  handle.building = building;
  handle.fp = building.footprint ?? undefined;
  return building;
}
