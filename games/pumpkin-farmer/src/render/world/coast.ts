// The shore: lighthouse and cottage on the bluff, the dock, the boat, and the driftwood, pebbles and ruts on the sand.
import * as THREE from "three";
import {
  PI,
  rng,
  M,
  C,
  part,
  mergeLocal,
  ICO0,
  CYL,
  CYL8,
  BOX,
} from "../kit.js";
import { PLACES, ROAD } from "../../sim/layout.js";
import { BENDS, heightAt } from "./terrain.js";
import { SEA_Y } from "./sea.js";
import { noShadow, type Stage } from "./stage.js";

const LH = PLACES.lighthouse,
  LY = 2.8;

/** The lighthouse is a tappable hero; the cottage beside it is static. Returns the lamp and window materials the sky lights. */
export function buildLighthouse({ hero, statics }: Stage) {
  const lampMat = M(0xfff1b8, { emissive: 0xffe08a, emissiveIntensity: 0.4 });
  const windowMat = M(0x5a4a38, { emissive: 0xffc070, emissiveIntensity: 0 });
  const white = C(0xf1ede4),
    red = C(0xb5543f),
    g = hero("lighthouse", LH.x, LY, LH.z);
  part(
    new THREE.CylinderGeometry(0.5, 0.8, 4.0, 8),
    white,
    [0, 2, 0],
    [1, 1, 1],
    [0, 0, 0],
    g,
  );
  part(
    new THREE.CylinderGeometry(0.585, 0.625, 0.55, 8),
    red,
    [0, 2.6, 0],
    [1, 1, 1],
    [0, 0, 0],
    g,
  );
  part(CYL8, C(0x3e3b38), [0, 4.06, 0], [0.82, 0.12, 0.82], [0, 0, 0], g);
  noShadow(part(CYL8, lampMat, [0, 4.42, 0], [0.42, 0.6, 0.42], [0, 0, 0], g));
  part(
    new THREE.ConeGeometry(0.58, 0.6, 8),
    red,
    [0, 5.0, 0],
    [1, 1, 1],
    [0, 0, 0],
    g,
  );
  part(ICO0, C(0x3e3b38), [0, 5.38, 0], [0.09, 0.09, 0.09], [0, 0, 0], g);
  part(BOX, C(0x5a4a3c), [-0.62, 0.45, 0.35], [0.06, 0.9, 0.5], [0, 0.5, 0], g);
  mergeLocal(g, true);

  part(
    BOX,
    white,
    [13.9, LY + 0.7, -18.2],
    [2.2, 1.4, 1.8],
    [0, 0, 0],
    statics,
  );
  part(
    new THREE.ConeGeometry(1.75, 0.9, 4),
    C(0x6e6a6a),
    [13.9, LY + 1.85, -18.2],
    [1, 1, 0.82],
    [0, PI / 4, 0],
    statics,
  );
  for (const dx of [-0.5, 0.5])
    noShadow(
      part(
        BOX,
        windowMat,
        [13.9 + dx, LY + 0.8, -17.28],
        [0.36, 0.4, 0.04],
        [0, 0, 0],
        statics,
      ),
    );

  return {
    /** flash: 0..1, the foghorn toy's pulse on the lamp. */
    setNight(night: number, flash: number) {
      windowMat.emissiveIntensity = night * 1.8;
      lampMat.emissiveIntensity =
        0.4 + night * 4 + Math.sin(flash * PI * 3) ** 2 * 5;
    },
  };
}

export function buildDock({ statics }: Stage) {
  part(
    BOX,
    C(0x9b8774),
    [13.0, -0.36, 6.0],
    [6.6, 0.12, 1.1],
    [0, 0, 0],
    statics,
  );
  for (const x of [10.4, 12.4, 14.4, 16.1])
    for (const dz of [-0.5, 0.5])
      part(
        CYL,
        C(0x7d6a58),
        [x, -1.1, 6 + dz],
        [0.08, 1.6, 0.08],
        [0, 0, 0],
        statics,
      );
}

export function buildBoat({ hero }: Stage) {
  const boat = hero("boat", PLACES.boat.x, SEA_Y, PLACES.boat.z, 0.4);
  part(
    new THREE.SphereGeometry(1, 8, 4, 0, PI * 2, PI / 2, PI / 2),
    M(0xe8e0cf, { side: THREE.DoubleSide }),
    [0, 0.18, 0],
    [0.55, 0.38, 1.3],
    [0, 0, 0],
    boat,
  );
  part(BOX, C(0x8fb9b1), [0, 0.12, 0], [0.9, 0.06, 0.2], [0, 0, 0], boat);
  mergeLocal(boat);
  return { boat };
}

export function buildShoreDetail({ statics }: Stage) {
  const r = rng(700);
  part(
    CYL,
    C(0xc2b8a6),
    [9.6, -0.42, 8.6],
    [0.12, 2.2, 0.12],
    [0, 0, 1.35],
    statics,
  );
  for (let i = 0; i < 18; i++) {
    const x = r.rr(8.8, 10.4);
    part(
      ICO0,
      C(r.pick([0xb8b1a3, 0x9e988c, 0xcfc6b4])),
      [x, heightAt(x, 0), r.rr(-10, 19)],
      [r.rr(0.06, 0.14), r.rr(0.05, 0.09), r.rr(0.06, 0.14)],
      [0, r.rand() * 3, 0],
      statics,
    );
  }
  // ruts in the sand: the beach road's two lanes north into the fog, the beach lot's spur, and into each of its spaces
  const rut = C(0xc4b088),
    tilt = Math.atan(1.23 / 3),
    D = ROAD.sand,
    SPX = D.at + D.turn;
  const rutZ = (x: number, z0: number, z1: number) =>
    part(
      BOX,
      rut,
      [x, heightAt(x, 0) + 0.012, (z0 + z1) / 2],
      [0.16, 0.02, Math.abs(z1 - z0)],
      [0, 0, -tilt],
      statics,
    );
  for (const [z0, e, radius] of BENDS)
    for (const dx of [-0.32, 0.32]) rutZ(e + radius + dx, z0 - radius, -20.2);
  for (const dx of [-0.32, 0.32])
    rutZ(SPX + dx, ROAD.z + D.turn, (D.spots.at(-1) ?? 0) + D.bay + 0.6);
  for (const z of D.spots)
    for (const dz of [-0.32, 0.32]) {
      const x0 = SPX + D.bay,
        x1 = D.x + 0.5,
        xm = (x0 + x1) / 2;
      part(
        BOX,
        rut,
        [xm, heightAt(xm, 0) + 0.012, z + dz],
        [(x1 - x0) / Math.cos(tilt), 0.02, 0.16],
        [0, 0, -tilt],
        statics,
      );
    }
}
