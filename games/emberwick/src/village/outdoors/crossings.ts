// Stone bridge over the river on the east road. The deck climbs from each bank to a flat
// span; the arch under the span is cut from the water level up to the deck.
import { PI, lerp } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, quad } from "../../core/geometry/primitives.js";
import { WATER_Y, addColW, walkRamp, walkRect } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { WOOD } from "../../props/context.js";
import { barrel, crate } from "../../props/interior-fixtures.js";
import { lampPost } from "../../props/specialty-fixtures.js";
import { OUT } from "../../core/geometry/batches.js";
import { DOCK } from "../state.js";

const STONE_BRIDGE = {
  z: 6.6,
  westX: 36.2,
  eastX: 53.6,
  spanStartX: 40.4,
  spanEndX: 49.4,
  archStartX: 39.2,
  archEndX: 50.6,
  width: 3.6,
  segments: 30,
  minSpanHeight: 1.3,
  spanClearance: 0.7,
  archClearance: 0.65,
  deepestBottom: -1.8,
  parapetInset: 0.15,
  walkInset: 0.5,
  lampSetback: 0.6,
  lampOffsetZ: 2.4,
};
const BRIDGE_STONE_COLOR = 0x9a9488;
const BRIDGE_PAVING_COLOR = 0xa8a092;
const BRIDGE_PARAPET_COLOR = 0xa8a296;
const BRIDGE_POST_COLOR = 0xb0aa9e;

interface BridgeProfile {
  westY: number;
  eastY: number;
  spanY: number;
  topAt(x: number): number;
}

function bridgeProfile(): BridgeProfile {
  const {
    z,
    westX,
    eastX,
    spanStartX,
    spanEndX,
    minSpanHeight,
    spanClearance,
  } = STONE_BRIDGE;
  const westY = Math.max(0, terrainH(westX, z)),
    eastY = Math.max(0, terrainH(eastX, z));
  const spanY = Math.max(minSpanHeight, Math.max(westY, eastY) + spanClearance);
  const topAt = (x: number) =>
    x < spanStartX
      ? lerp(westY, spanY, (x - westX) / (spanStartX - westX))
      : x > spanEndX
        ? lerp(spanY, eastY, (x - spanEndX) / (eastX - spanEndX))
        : spanY;
  return { westY, eastY, spanY, topAt };
}

function addBridgeSegment(i: number, profile: BridgeProfile) {
  const {
    z,
    westX,
    eastX,
    archStartX,
    archEndX,
    width,
    segments,
    archClearance,
    deepestBottom,
    parapetInset,
  } = STONE_BRIDGE;
  const roadHalf = width / 2 - 0.3;
  const x0 = westX + (i * (eastX - westX)) / segments,
    x1 = westX + ((i + 1) * (eastX - westX)) / segments,
    xm = (x0 + x1) / 2;
  const y0 = profile.topAt(x0),
    y1 = profile.topAt(x1),
    top = Math.min(y0, y1),
    u = (xm - archStartX) / (archEndX - archStartX);
  const archBottom =
    u > 0 && u < 1
      ? WATER_Y + Math.sin(u * PI) * (profile.spanY - archClearance - WATER_Y)
      : deepestBottom;
  const bottom = Math.min(archBottom, top - 0.5);
  box(
    xm,
    bottom,
    z,
    x1 - x0 + 0.02,
    top - 0.02 - bottom,
    width,
    BRIDGE_STONE_COLOR,
    PAT.STONE,
    {
      uv: 0,
    },
  );
  quad(
    [x0, y0 + 0.01, z + roadHalf],
    [x1, y1 + 0.01, z + roadHalf],
    [x1, y1 + 0.01, z - roadHalf],
    [x0, y0 + 0.01, z - roadHalf],
    BRIDGE_PAVING_COLOR,
    PAT.COBBLE,
    { occ: 0 },
  );
  const length = Math.hypot(x1 - x0, y1 - y0),
    slope = Math.atan2(y1 - y0, x1 - x0);
  for (const side of [-1, 1])
    box(
      xm,
      (y0 + y1) / 2 - 0.25,
      z + side * (width / 2 - parapetInset),
      length + 0.03,
      0.95,
      0.3,
      BRIDGE_PARAPET_COLOR,
      PAT.STONE,
      { rz: slope },
    );
}

function addBridgeEndPosts(profile: BridgeProfile) {
  const { z, westX, eastX, width, parapetInset } = STONE_BRIDGE;
  for (const side of [-1, 1])
    for (const x of [westX, eastX])
      box(
        x,
        profile.topAt(x) - 0.2,
        z + side * (width / 2 - parapetInset),
        0.45,
        1.2,
        0.45,
        BRIDGE_POST_COLOR,
        PAT.STONE,
      );
}

function addBridgeWalkways(profile: BridgeProfile) {
  const {
    z,
    westX,
    eastX,
    spanStartX,
    spanEndX,
    width,
    walkInset,
    parapetInset,
  } = STONE_BRIDGE;
  const walkWidth = width - walkInset;
  walkRamp(
    (westX + spanStartX) / 2,
    z,
    walkWidth,
    spanStartX - westX,
    profile.westY,
    profile.spanY,
    PI / 2,
  );
  walkRect(
    (spanStartX + spanEndX) / 2,
    z,
    spanEndX - spanStartX,
    walkWidth,
    profile.spanY,
  );
  walkRamp(
    (spanEndX + eastX) / 2,
    z,
    walkWidth,
    eastX - spanEndX,
    profile.eastY,
    profile.spanY,
    -PI / 2,
  );
  for (const side of [-1, 1])
    addColW(
      (westX + eastX) / 2,
      z + side * (width / 2 - parapetInset),
      (eastX - westX) / 2 + 0.2,
      0.18,
      1,
      0,
      -2,
      3.5,
    );
}

export function buildRiverBridge() {
  const { z, westX, eastX, segments, lampSetback, lampOffsetZ } = STONE_BRIDGE;
  const profile = bridgeProfile();
  B.reset();
  B.to(OUT);
  for (let i = 0; i < segments; i++) addBridgeSegment(i, profile);
  addBridgeEndPosts(profile);
  addBridgeWalkways(profile);
  lampPost(westX - lampSetback, z + lampOffsetZ);
  lampPost(eastX + lampSetback, z - lampOffsetZ);
}

// Fisher's dock: a plank deck on piles reaching into the river south of the bridge.
const FISHERS_DOCK = {
  z: 28,
  westX: 39.6,
  eastX: 44.2,
  width: 1.8,
  minDeckY: 0.16,
  deckAboveGround: 0.1,
};

export function buildFishersDock() {
  const { z, westX, eastX, width, minDeckY, deckAboveGround } = FISHERS_DOCK;
  DOCK.y = Math.max(minDeckY, terrainH(westX + 0.4, z) + deckAboveGround);
  const y = DOCK.y;
  const midX = (westX + eastX) / 2;
  B.reset();
  B.to(OUT);
  box(midX, y - 0.12, z, eastX - westX, 0.12, width, WOOD.mid, PAT.PLANK);
  for (const x of [westX + 0.3, midX, eastX - 0.2])
    for (const side of [-1, 1])
      cyl(x, -1.6, z + side * 0.8, 0.09, 0.1, 1.95, 6, WOOD.dark, PAT.BARK);
  walkRect(midX, z, eastX - westX, width, y);
  barrel(eastX - 0.5, z + 0.55, { h: 0.6, r: 0.22, y });
  crate(westX + 1.2, z - 0.5, 0.2, 0.4, { y });
}
