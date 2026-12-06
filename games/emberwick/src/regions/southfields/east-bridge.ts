// ---- Southfields: the east road's bridge over the river ------------------------------------------------
import { PI, lerp, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { box, cyl } from "../../core/geometry/primitives.js";
import { addColW, walkRamp, walkRect } from "../../core/physics.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { WOOD } from "../../props/context.js";
import { startSouthfieldsBatch } from "./road.js";

const BRIDGE = {
  z: 135.6,
  westBank: 56.2,
  eastBank: 75.5,
  deckY: 1.15,
  levelFrom: 60,
  levelTo: 71.5,
  halfWidth: 1.45,
  plankLength: 0.32,
  postSpacing: 2.4,
  railSpacing: 1.0,
};

// Deck height along the bridge: ramps up from each bank, level in the middle.
function bridgeDeckY(x: number, westY: number, eastY: number): number {
  if (x < BRIDGE.levelFrom) {
    return lerp(
      westY,
      BRIDGE.deckY,
      (x - BRIDGE.westBank) / (BRIDGE.levelFrom - BRIDGE.westBank),
    );
  }
  if (x > BRIDGE.levelTo) {
    return lerp(
      BRIDGE.deckY,
      eastY,
      (x - BRIDGE.levelTo) / (BRIDGE.eastBank - BRIDGE.levelTo),
    );
  }
  return BRIDGE.deckY;
}

export function buildEastBridge() {
  const { z, westBank, eastBank, levelFrom, levelTo, halfWidth } = BRIDGE;
  startSouthfieldsBatch(0);
  const westY = terrainH(westBank, z);
  const eastY = terrainH(eastBank, z);
  const deckAt = (x: number) => bridgeDeckY(x, westY, eastY);
  for (let x = westBank; x < eastBank; x += BRIDGE.plankLength) {
    const y = deckAt(x + 0.16);
    box(
      x + 0.16,
      y - 0.12,
      z,
      0.3,
      0.12,
      2.8,
      vary(WOOD.mid, 0.08),
      PAT.PLANK,
      { uv: 0 },
    );
  }
  for (let x = westBank + 1; x < eastBank; x += BRIDGE.postSpacing) {
    for (const side of [-1, 1]) {
      cyl(
        x,
        -1.8,
        z + side * halfWidth,
        0.11,
        0.12,
        deckAt(x) + 2.8,
        6,
        WOOD.dark,
        PAT.BARK,
      );
    }
  }
  for (const side of [-1, 1]) {
    for (let x = westBank; x < eastBank - 0.1; x += BRIDGE.railSpacing) {
      const y0 = deckAt(x);
      const y1 = deckAt(x + BRIDGE.railSpacing);
      const rise = Math.atan2(y1 - y0, 1);
      box(
        x + 0.5,
        (y0 + y1) / 2 + 0.85,
        z + side * halfWidth,
        1.02,
        0.07,
        0.07,
        WOOD.dark,
        PAT.PLANK,
        { rz: rise },
      );
    }
  }
  walkRamp(
    (westBank + levelFrom) / 2,
    z,
    2.6,
    levelFrom - westBank,
    westY,
    BRIDGE.deckY,
    PI / 2,
  );
  walkRect(
    (levelFrom + levelTo) / 2,
    z,
    levelTo - levelFrom,
    2.6,
    BRIDGE.deckY,
  );
  walkRamp(
    (levelTo + eastBank) / 2,
    z,
    2.6,
    eastBank - levelTo,
    eastY,
    BRIDGE.deckY,
    -PI / 2,
  );
  for (const side of [-1, 1]) {
    addColW(
      (westBank + eastBank) / 2,
      z + side * 1.5,
      (eastBank - westBank) / 2,
      0.12,
      1,
      0,
      -2,
      3,
    );
  }
}
