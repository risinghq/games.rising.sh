// ---- pillars of the founders' chamber ----
import { PAT } from '../../../core/materials/pattern_ids_uniforms.js';
import { box } from '../../../core/geometry/primitives.js';
import { colBox } from '../../../core/physics.js';


const PILLAR_OFFSET = 2.1;
const PILLAR_CORNERS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
const PILLAR_SHAFT = { width: 0.62, height: 3.1, color: 0x8e8c80 };
const PILLAR_CAP = { width: 0.84, rise: 2.75, thickness: 0.3, color: 0x7e7c70 };
const PILLAR_COLLISION = { width: 0.66, bottom: -0.2, top: 3 };

export function furnishPillars(c: { x: number; z: number }) {
  for (const [sx, sz] of PILLAR_CORNERS) {
    const x = c.x + sx * PILLAR_OFFSET,
      z = c.z + sz * PILLAR_OFFSET;
    box(
      x,
      0,
      z,
      PILLAR_SHAFT.width,
      PILLAR_SHAFT.height,
      PILLAR_SHAFT.width,
      PILLAR_SHAFT.color,
      PAT.STONE,
      { occ: 1 },
    );
    box(
      x,
      PILLAR_CAP.rise,
      z,
      PILLAR_CAP.width,
      PILLAR_CAP.thickness,
      PILLAR_CAP.width,
      PILLAR_CAP.color,
      PAT.STONE,
    );
    colBox(
      x,
      z,
      PILLAR_COLLISION.width,
      PILLAR_COLLISION.width,
      PILLAR_COLLISION.bottom,
      PILLAR_COLLISION.top,
    );
  }
}
