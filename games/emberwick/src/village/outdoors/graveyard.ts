// Graveyard beside the chapel: a fenced yard with a grid of gravestones.
import { rnd } from "../../core/shared.js";
import { B } from "../../core/geometry/builder.js";
import { fence, gravestone, jackOLantern } from "../../props/outdoor.js";
import { OUT } from "../../core/geometry/batches.js";

const GRAVEYARD_FENCE: [number, number][] = [
  [31.6, -26.5],
  [31.6, -40],
  [41, -40],
  [41, -26.5],
  [35, -26.5],
];
const GRAVEYARD_FENCE_COLOR = 0x3a3a3a;
const GRAVEYARD_FENCE_HEIGHT = 1.0;
const GRAVEYARD_ROWS = 3;
const GRAVEYARD_COLUMNS = 4;
const GRAVEYARD_ORIGIN = { x: 33.4, z: -29 };
const GRAVEYARD_COLUMN_SPACING = 2.1;
const GRAVEYARD_ROW_SPACING = 3.4;
const GRAVEYARD_JITTER = 0.3;

export function buildGraveyard() {
  B.reset();
  B.to(OUT);
  fence(GRAVEYARD_FENCE, {
    c: GRAVEYARD_FENCE_COLOR,
    h: GRAVEYARD_FENCE_HEIGHT,
  });
  for (let row = 0; row < GRAVEYARD_ROWS; row++) {
    for (let col = 0; col < GRAVEYARD_COLUMNS; col++) {
      const x =
        GRAVEYARD_ORIGIN.x +
        col * GRAVEYARD_COLUMN_SPACING +
        rnd(-GRAVEYARD_JITTER, GRAVEYARD_JITTER);
      const z =
        GRAVEYARD_ORIGIN.z -
        row * GRAVEYARD_ROW_SPACING +
        rnd(-GRAVEYARD_JITTER, GRAVEYARD_JITTER);
      gravestone(x, z, 0, row * GRAVEYARD_COLUMNS + col);
    }
  }
  jackOLantern(36.8, -36.8, 0.22, 0.3);
  jackOLantern(34.2, -30.4, 0.2, -0.4);
}
