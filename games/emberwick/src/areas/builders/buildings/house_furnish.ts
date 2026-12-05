// ---- houses: furniture for each room -----------------------------------------------------------
import { CoreVec2, PI, TAU, clamp, pick } from "../../../core/shared.js";
import { candle } from "../../../props/context.js";
import {
  armchair,
  bed,
  chair,
  dresser,
  nightstand,
  roundTable,
  stool,
  table,
  wardrobe,
} from "../../../props/furniture.js";
import { jar, mug, plate } from "../../../props/tableware.js";
import {
  barrel,
  chest,
  counter,
  crate,
  kegRack,
  rug,
  sack,
} from "../../../props/interior_fixtures.js";
import {
  chandelier,
  lanternHang,
  plantPot,
} from "../../../props/lights_plants.js";
import { hayBale } from "../../../props/specialty_fixtures.js";
import { cart } from "../../../props/outdoor.js";
import { Building } from "../../../build/building_state.js";
import {
  fireplace,
  hangingHerbs,
  shelfUnit,
} from "../../../village/room_props.js";
import { EditorHandle, EditorProps } from "../../types.js";

export interface HouseFurnishContext {
  handle: EditorHandle;
  props: EditorProps;
  variant: string;
  innerHalfWidth: number;
  innerHalfDepth: number;
  floors: number;
  levels: number[];
  wallTop: number;
  hearth: string;
  hearthLabel: string;
  stairX: number;
  fire: ReturnType<typeof fireplace> | null;
}

// One floor's room: its inner half-sizes and the picks that give each house its own colours.
interface HouseRoom {
  ix: number;
  iz: number;
  ceiling: number;
  hasTwoFloors: boolean;
  stairX: number;
  blanket: number;
  rugColor: number;
  chairColor: number;
  lamp: (x?: number, z?: number, intensity?: number) => void;
}

const BLANKET_COLORS = [0x8a4a6a, 0x2a4a6a, 0x6a7a3a, 0x8c2f2f, 0x7a5a2a];
const SECOND_BLANKET_COLORS = [0x2a4a6a, 0x6a7a3a, 0x8c2f2f];
const RUG_COLORS = [0x6a3a5a, 0x8a2f2a, 0x3a5a6a, 0x7a4a2a];
const CHAIR_COLORS = [0x6a5a3a, 0x7a2f2a, 0x3a5a6a];
const JAR_COLORS = [0xc9b48a, 0x9e6a3c, 0x7d8a5a, 0xb05a3a];

// Where the ceiling lamp hangs below the ceiling, and the reach of its light.
const LAMP_DROP = 0.45;
const LAMP_RANGE = 7;
const LAMP_CHAIN = 0.25;
const LAMP_DEFAULT_INTENSITY = 3.2;
// An upper floor's ceiling sits this far under the next floor's level.
const CEILING_BELOW_NEXT_FLOOR = 0.24;

const TABLE_TOP = 0.78;
const BED_LENGTH = 1.9;

export function furnishHouse(
  _building: Building,
  floor: number,
  context: HouseFurnishContext,
): void {
  const ix = context.innerHalfWidth;
  const iz = context.innerHalfDepth;
  const levels = context.levels;
  const hasNextFloor = floor + 1 < levels.length;
  const ceiling =
    (hasNextFloor
      ? levels[floor + 1] - CEILING_BELOW_NEXT_FLOOR
      : context.wallTop) - levels[floor];
  const lamp = (x = 0, z = 0.2, intensity = LAMP_DEFAULT_INTENSITY) =>
    lanternHang(x, ceiling - LAMP_DROP, z, {
      night: 0,
      int: intensity,
      range: LAMP_RANGE,
      chain: LAMP_CHAIN,
    });

  // These picks are drawn on every call, in this order, to keep the random sequence stable.
  const blanket = pick(BLANKET_COLORS);
  const rugColor = pick(RUG_COLORS);
  const chairColor = pick(CHAIR_COLORS);
  const room: HouseRoom = {
    ix,
    iz,
    ceiling,
    hasTwoFloors: context.floors === 2,
    stairX: context.stairX,
    blanket,
    rugColor,
    chairColor,
    lamp,
  };

  if (context.variant === "barn") return furnishBarn(room);
  if (floor > 0) return furnishBedroom(room);
  const hasHearth = context.hearth !== "none";
  if (hasHearth) furnishHearth(room, context);
  const inside = context.props.inside!;
  if (inside === "home") furnishHome(room, hasHearth);
  else if (inside === "shop") furnishShop(room);
  else if (inside === "tavern") furnishTavern(room);
  else lamp();
}

function furnishBarn(room: HouseRoom): void {
  const { ix, iz } = room;
  hayBale(-ix + 0.6, -iz + 0.4, 0);
  hayBale(-ix + 0.6, -iz + 1.1, 0.04);
  hayBale(-ix + 0.62, -iz + 0.75, PI / 2, 0.5);
  hayBale(ix - 0.6, -iz + 0.4, 0);
  hayBale(ix - 0.62, -iz + 1.1, -0.05);
  // A cart only fits in a wide barn.
  const CART_MIN_HALF_WIDTH = 4;
  if (ix > CART_MIN_HALF_WIDTH) cart(0.3, -iz * 0.3, 0.2);
  barrel(-ix + 0.5, iz - 0.6);
  barrel(-ix + 1.12, iz - 0.5, { h: 0.7, r: 0.26 });
  lanternHang(0, room.ceiling - 0.9, 0, {
    night: 0,
    int: 3,
    range: LAMP_RANGE,
    chain: 0.6,
  });
}

const HEARTH_MIN_WIDTH = 1.2;
const HEARTH_MAX_WIDTH = 1.8;
// The hearth leaves this much of the west wall free.
const HEARTH_WALL_MARGIN = 1.3;
const HEARTH_DEPTH = 0.8;
const HEARTH_LIGHT = 8;

function furnishHearth(room: HouseRoom, context: HouseFurnishContext): void {
  const { ix, iz } = room;
  const width = clamp(
    iz * 2 - HEARTH_WALL_MARGIN,
    HEARTH_MIN_WIDTH,
    HEARTH_MAX_WIDTH,
  );
  const fire = fireplace(-ix + 0.45, 0, PI / 2, {
    w: width,
    d: HEARTH_DEPTH,
    ch: room.ceiling - 0.02,
    int: HEARTH_LIGHT,
    pot: context.props.inside !== "shop",
    kf: context.handle.fid + ":hearth",
    lit: context.hearth === "lit",
    label: context.hearthLabel,
  });
  context.fire = fire;
  // A home-made hearth fills the lantern but teaches nothing.
  if (fire) fire.teach = false;
}

// Room needed for each piece of a home's furniture, as an inner half-width.
const HOME_BED_MIN_HALF_WIDTH = 2.6;
const HOME_DRESSER_MIN_HALF_WIDTH = 3.2;
const HOME_TWO_FLOOR_DRESSER_MIN_HALF_WIDTH = 3;
const HOME_STORE_MIN_HALF_WIDTH = 3;
const ARMCHAIR_MIN_HALF_DEPTH = 2.0;
const SECOND_CHAIR_CLEARANCE = 0.75;

function furnishHome(room: HouseRoom, hasHearth: boolean): void {
  const { ix, iz, hasTwoFloors } = room;
  if (hasHearth) {
    rug(-ix + 1.7, 0, PI / 2, 2.0, 1.5, room.rugColor);
    if (iz > ARMCHAIR_MIN_HALF_DEPTH) {
      armchair(
        -ix + 1.75,
        Math.min(0.95, iz - 0.75),
        -PI / 2 + 0.35,
        room.chairColor,
      );
    }
  }
  const tableX = hasTwoFloors ? Math.min(0.5, room.stairX - 1.9) : ix * 0.22;
  const tableZ = -Math.min(0.5, iz * 0.2);
  table(tableX, tableZ, 0, 1.2, 0.75);
  chair(tableX, tableZ + 0.62, PI);
  const sideChairClearsStairs =
    tableX + 1.0 < room.stairX - SECOND_CHAIR_CLEARANCE;
  if (!hasTwoFloors || sideChairClearsStairs)
    chair(tableX + 0.8, tableZ, -PI / 2);
  candle(tableX + 0.15, TABLE_TOP, tableZ - 0.05, { light: true });
  mug(tableX - 0.25, TABLE_TOP, tableZ + 0.1);
  plate(tableX - 0.05, TABLE_TOP, tableZ + 0.15, "bread");

  if (!hasTwoFloors) {
    if (ix >= HOME_BED_MIN_HALF_WIDTH) {
      bed(ix - 1.15, -iz + 0.62, PI / 2, {
        len: BED_LENGTH,
        blanket: room.blanket,
      });
    }
    if (ix >= HOME_DRESSER_MIN_HALF_WIDTH) dresser(-ix * 0.15, -iz + 0.3, 0);
  } else if (ix >= HOME_TWO_FLOOR_DRESSER_MIN_HALF_WIDTH) {
    dresser(-ix * 0.2, -iz + 0.3, 0);
  }
  hangingHerbs(tableX, room.ceiling - 0.02, tableZ - 0.9, 4);
  if (!hasTwoFloors && ix >= HOME_STORE_MIN_HALF_WIDTH) {
    barrel(ix - 0.45, iz - 0.45, { top: "apples" });
    sack(ix - 1.15, iz - 0.4, 0.3);
  }
  room.lamp(tableX, 0.4);
}

const COUNTER_TOP = 1.05;
const SHOP_COUNTER_MAX_LENGTH = 2.8;
const SHOP_JAR_COUNT = 3;
const SHOP_JAR_SPACING = 0.25;

function furnishShop(room: HouseRoom): void {
  const { ix, iz, hasTwoFloors } = room;
  const counterLength = Math.min(SHOP_COUNTER_MAX_LENGTH, ix * 1.1);
  const counterX = -ix * 0.1;
  const counterZ = -iz * 0.15;
  counter(counterX, counterZ, 0, counterLength);
  candle(counterX + counterLength * 0.35, COUNTER_TOP, counterZ, {
    light: true,
  });
  for (let i = 0; i < SHOP_JAR_COUNT; i++) {
    const x = counterX - counterLength * 0.3 + i * SHOP_JAR_SPACING;
    jar(x, COUNTER_TOP, counterZ - 0.1, pick(JAR_COLORS));
  }
  shelfUnit(-ix * 0.45, -iz + 0.22, 0, 1.6, 2.0, "mixed");
  if (!hasTwoFloors) shelfUnit(ix * 0.45, -iz + 0.22, 0, 1.6, 2.0, "mixed");
  crate(-ix + 0.45, iz - 0.45, 0.2, 0.55, { fill: "apples" });
  if (!hasTwoFloors) {
    barrel(ix - 0.45, iz - 0.45, { top: "apples" });
    sack(ix - 0.5, iz - 1.2, 0.4);
  }
  room.lamp(counterX, 0.6);
}

const TAVERN_COUNTER_MAX_LENGTH = 3.2;
const TAVERN_COUNTER_GAP_FROM_STAIRS = 1.4;
const KEG_WIDTH = 0.7;
const KEG_MIN_COUNT = 2;
const KEG_MAX_COUNT = 4;
const TAVERN_MUG_COUNT = 3;
const TAVERN_SECOND_TABLE_MIN_HALF_WIDTH = 3;
const STOOLS_PER_TABLE = 3;
const STOOL_RING_RADIUS = 0.9;
const STOOL_RING_PHASE = 0.5;
const ROUND_TABLE_TOP = 0.76;

function furnishTavern(room: HouseRoom): void {
  const { ix, iz, hasTwoFloors } = room;
  const counterLength = Math.min(TAVERN_COUNTER_MAX_LENGTH, ix * 1.1);
  const counterX = hasTwoFloors
    ? Math.min(
        ix * 0.1,
        room.stairX - TAVERN_COUNTER_GAP_FROM_STAIRS - counterLength / 2,
      )
    : ix * 0.1;
  counter(counterX, -iz + 1.05, 0, counterLength);
  const kegs = clamp(
    Math.floor(counterLength / KEG_WIDTH),
    KEG_MIN_COUNT,
    KEG_MAX_COUNT,
  );
  kegRack(counterX, -iz + 0.35, 0, kegs);
  for (let i = 0; i < TAVERN_MUG_COUNT; i++) {
    mug(
      counterX - counterLength * 0.3 + i * counterLength * 0.3,
      COUNTER_TOP,
      -iz + 1.0,
    );
  }

  const tables: CoreVec2[] = [[-ix * 0.25, iz * 0.4]];
  if (!hasTwoFloors && ix > TAVERN_SECOND_TABLE_MIN_HALF_WIDTH)
    tables.push([ix * 0.45, iz * 0.35]);
  for (const [x, z] of tables) {
    roundTable(x, z, 0.55);
    for (let i = 0; i < STOOLS_PER_TABLE; i++) {
      const angle = (i * TAU) / STOOLS_PER_TABLE + STOOL_RING_PHASE;
      stool(
        x + Math.cos(angle) * STOOL_RING_RADIUS,
        z + Math.sin(angle) * STOOL_RING_RADIUS,
      );
    }
    candle(x, ROUND_TABLE_TOP, z, { light: true });
    mug(x + 0.2, ROUND_TABLE_TOP, z - 0.1);
  }
  chandelier(0, room.ceiling - 0.15, 0.2, 0.55, 6, { int: 6, chain: 0.3 });
}

const SECOND_BED_MIN_HALF_WIDTH = 3.4;
const WARDROBE_MIN_HALF_DEPTH = 2.6;

// Upstairs is a bedroom kept to the west side, clear of the stairwell.
function furnishBedroom(room: HouseRoom): void {
  const { ix, iz } = room;
  bed(-ix + 1.15, -iz + 0.62, PI / 2, {
    len: BED_LENGTH,
    blanket: room.blanket,
  });
  nightstand(-ix + 0.35, -iz + 1.55, PI / 2);
  if (ix > SECOND_BED_MIN_HALF_WIDTH) {
    bed(-ix + 3.3, -iz + 0.62, PI / 2, {
      len: BED_LENGTH,
      blanket: pick(SECOND_BLANKET_COLORS),
    });
  }
  rug(-ix * 0.35, 0.4, 0, 2.2, 1.4, room.rugColor);
  chest(-ix + 0.6, iz - 0.55, PI / 2);
  if (iz > WARDROBE_MIN_HALF_DEPTH) wardrobe(-ix + 0.32, iz - 1.8, PI / 2);
  plantPot(-ix * 0.1, iz - 0.3);
  room.lamp(-ix * 0.3, 0);
}
