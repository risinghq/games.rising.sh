// The tile's cut faces: strata layers, the beach wedge, the lighthouse bluff, stones in the faces and the rocks that
// hang under the floating tile.
import * as THREE from "three";
import { rng, C, part, ICO0, BOX } from "../kit.js";
import { LAND_E, SHORE_E } from "./terrain.js";
import type { N5, Stage } from "./stage.js";

export function buildStrata({ statics }: Stage) {
  const r = rng(101);
  const slab = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    hex: number,
  ) =>
    part(
      BOX,
      C(hex),
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [x1 - x0, y1 - y0, z1 - z0],
      [0, 0, 0],
      statics,
    );
  slab(-20, LAND_E, -0.26, -0.02, -20, 20, 0x7f9469);
  slab(-20, LAND_E, -1.3, -0.26, -20, 20, 0x7a5c43);
  slab(-20, LAND_E, -2.3, -1.3, -20, 20, 0xa28768);
  slab(-20, 20, -3.3, -2.3, -20, 20, 0x9a958c);
  slab(-20, 20, -4.3, -3.3, -20, 20, 0x858079);
  slab(SHORE_E, 20, -2.3, -1.9, -11, 20, 0xc9b891);

  const wedge = new THREE.Shape();
  wedge.moveTo(LAND_E, -0.02);
  wedge.lineTo(SHORE_E, -1.25);
  wedge.lineTo(SHORE_E, -2.3);
  wedge.lineTo(LAND_E, -2.3);
  wedge.closePath();
  const beach = new THREE.ExtrudeGeometry(wedge, {
    depth: 40,
    bevelEnabled: false,
  });
  beach.translate(0, 0, -20);
  part(beach, C(0xd8c8a1), [0, 0, 0], [1, 1, 1], [0, 0, 0], statics);

  // bluff + lighthouse corner
  slab(SHORE_E, 20, -2.3, 2.6, -20, -11, 0xa29e95);
  slab(SHORE_E - 0.1, 20.05, 2.6, 2.8, -20.05, -10.95, 0x8fa278);
  for (let i = 0; i < 26; i++) {
    const onX = i < 13,
      s = r.rr(0.6, 1.4);
    const x = onX ? SHORE_E + r.rr(-0.3, 0.2) : r.rr(SHORE_E, 20),
      z = onX ? r.rr(-19.6, -11) : -11 + r.rr(-0.2, 0.3);
    part(
      ICO0,
      C(r.pick([0x9c988f, 0xa8a49b, 0x8f8b84])),
      [x, r.rr(-1.6, 2.2), z],
      [s, s * r.rr(0.8, 1.3), s],
      [r.rand() * 3, r.rand() * 3, 0],
      statics,
    );
  }
  // stones poking out of the cut faces
  for (let i = 0; i < 60; i++) {
    const side = i % 4,
      s = r.rr(0.18, 0.42);
    let x,
      z,
      y = r.rr(-3.9, -0.6);
    if (side === 0) {
      x = r.rr(-19.5, 19.5);
      z = 20;
    } else if (side === 1) {
      x = r.rr(-19.5, 19.5);
      z = -20;
    } else if (side === 2) {
      x = -20;
      z = r.rr(-19.5, 19.5);
    } else {
      x = 20;
      z = r.rr(-19.5, 19.5);
    }
    if (x > LAND_E && y > -2.4 && !(z < -11 && x > SHORE_E))
      y = r.rr(-3.9, -2.5);
    part(
      ICO0,
      C(r.pick([0x8a867f, 0x77736d, 0xa39f97])),
      [x, y, z],
      [s, s * 0.8, s],
      [r.rand() * 3, r.rand() * 3, 0],
      statics,
    );
  }
  // Rocks hanging under the floating tile. Their random tilt must never poke a corner up through the tile, so sink any that would.
  const box = new THREE.Box3();
  for (const [x, z, sx, sy, sz] of [
    [-12, -8, 7, 4.5, 6],
    [2, 6, 8, 5, 7],
    [-5, 12, 6, 4, 6],
    [13, -12, 6, 5, 6],
    [14, 9, 5, 3.5, 6],
    [-15, 12, 5, 3.5, 5],
    [5, -13, 5, 4, 5],
  ] satisfies N5[]) {
    const m = part(
      ICO0,
      C(0x8a8680),
      [x, -5.4, z],
      [sx, sy, sz],
      [r.rand(), r.rand() * 3, r.rand() * 0.4],
      statics,
    );
    m.updateMatrixWorld(true);
    const top = box.setFromObject(m, true).max.y;
    if (top > -2.6) m.position.y -= top + 2.6;
  }
}
