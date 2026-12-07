// Orrin's undercroft: an octagonal vault. Walls are numbered 0-7 clockwise from the north.
import { PI, TAU } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, torus } from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import { MET, light } from "../../props/context.js";
import { bookshelf } from "../../props/furniture.js";
import { wallShelf } from "../../props/tableware.js";
import { chest, rug } from "../../props/interior-fixtures.js";
import type { Building } from "../../core/geometry/building-state.js";
import { stairs } from "../../build/stairs-fixtures.js";
import { kfire } from "../../core/kfires.js";
import { UGP, ugBatch } from "../state.js";
import { ugIn } from "../props/scope.js";
import { torchSconce } from "../props/lighting.js";
import { crystalCluster } from "../props/cave.js";
import { coinPile } from "../props/remains.js";
import { cage, magicCircle } from "../props/structures.js";

export const VAULT_APOTHEM = 4.6 * Math.cos(PI / 8);
export const VAULT_WALL_THICKNESS = 0.38;

// Position and facing angle for a prop against wall `wall`, `inset` metres from its face.
function vaultWallSpot(wall: number, inset = 0.25): [number, number, number] {
  const angle = (wall * PI) / 4;
  const distance = VAULT_APOTHEM - VAULT_WALL_THICKNESS - inset;
  return [Math.sin(angle) * distance, Math.cos(angle) * distance, angle + PI];
}

// The summoning circle and the Hearthstone's cradle, empty.
function addHearthstoneCradle(): void {
  magicCircle(0.75, 0.2, 1.35, 0xa080ff);
  B.push(0.75, 0, 0.2, 0);
  cyl(0, 0, 0, 0.3, 0.38, 0.12, 8, 0x4a4c58, PAT.STONE, { r0: PI / 8 });
  cyl(0, 0.12, 0, 0.14, 0.2, 0.75, 8, 0x5a5c68, PAT.STONE, { r0: PI / 8 });
  cyl(0, 0.87, 0, 0.26, 0.16, 0.1, 8, 0x4a4c58, PAT.STONE, { r0: PI / 8 });
  colCirc(0, 0, 0.42, 0, 1.2);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU;
    cyl(
      Math.cos(angle) * 0.15,
      0.97,
      Math.sin(angle) * 0.15,
      0.012,
      0.02,
      0.26,
      4,
      MET.iron,
      PAT.METAL,
      {
        rz: Math.cos(angle) * 0.45,
        rx: -Math.sin(angle) * 0.45,
      },
    );
  }
  torus(0, 1.0, 0, 0.13, 0.02, 4, 12, MET.brass, PAT.METAL, { rx: PI / 2 });
  B.pop();
}

// Three tall candles on an iron stand beside the cradle. They were burning when it happened.
function addCandleStand(): void {
  B.push(1.95, 0, -0.55, 0.4);
  cyl(0, 0, 0, 0.18, 0.22, 0.06, 8, MET.iron, PAT.METAL);
  cyl(0, 0.06, 0, 0.025, 0.03, 1.05, 6, MET.iron, PAT.METAL);
  box(0, 1.1, 0, 0.5, 0.03, 0.06, MET.iron, PAT.METAL);
  for (const offset of [-0.21, 0, 0.21]) {
    cyl(
      offset,
      1.12,
      0,
      0.03,
      0.032,
      0.22 + Math.abs(offset) * 0.3,
      6,
      0xf1e4c0,
    );
  }
  colCirc(0, 0, 0.25, 0, 1.4);
  const flame = B.wp(0, 1.42, 0);
  kfire("vault", "candle", flame.x, flame.y, flame.z, {
    s: 0.55,
    lit: false,
    ug: true,
    zone: "vault",
    int: 3,
    range: 6,
    label: "the candles by the cradle",
    memory: "vault",
  });
  B.pop();
  light(0.75, 1.6, 0.2, {
    color: 0x8a70d8,
    int: 2.5,
    range: 7,
    flick: 0.06,
    glow: 0.4,
    prio: 3,
  });
}

// The invisible hat sits on top of the bookshelf, for those who look properly.
function markInvisibleHatSpot(bookshelfWall: number): void {
  const [x, z, angle] = vaultWallSpot(bookshelfWall, 0.45);
  B.push(x, 2.52, z, angle);
  UGP.hatInvisible = B.wp(0, 0, 0);
  B.pop();
}

// Books, a strongbox and jars of things best not named.
function addVaultFurnishings(bookshelfWall: number): void {
  const [shelfX, shelfZ, shelfAngle] = vaultWallSpot(bookshelfWall, 0.2);
  bookshelf(shelfX, shelfZ, shelfAngle, { w: 1.9, h: 2.5, n: 6, c: 0x3a2a3a });

  const [chestX, chestZ, chestAngle] = vaultWallSpot(0, 0.5);
  chest(chestX - 0.4, chestZ, chestAngle, 0x4a2a3a);
  coinPile(chestX + 0.75, chestZ - 0.15, 0.3);

  const [jarX, jarZ, jarAngle] = vaultWallSpot(7, 0.2);
  wallShelf(jarX, 1.15, jarZ, jarAngle, 1.5, "jars");
  wallShelf(jarX, 1.7, jarZ, jarAngle, 1.5, "bottles");

  const [crystalX, crystalZ] = vaultWallSpot(1, 0.75);
  crystalCluster(crystalX, crystalZ, 0.9, 0x7ac8ff, { int: 3.5 });
}

// Glowing rune plaques on the walls, except behind the bookshelf.
function addRunePlaques(bookshelfWall: number): void {
  for (const wall of [0, 1, 3, 4, 7]) {
    if (wall === bookshelfWall) continue;
    const [x, z, angle] = vaultWallSpot(wall, -0.02);
    B.push(x, 1.55, z, angle + PI);
    box(0, 0, -0.04, 0.42, 0.62, 0.08, 0x3e4050, PAT.STONE);
    box(0, 0.12, 0.005, 0.16, 0.32, 0.02, 0x8ab0ff, 0, { em: 1.8, occ: 0 });
    B.pop();
  }
}

export function dressVault(T: Building, PT: number, VY: number) {
  const BOOKSHELF_WALL = 4;
  const floorOffsetY = VY - PT;

  ugIn("vault", () => {
    T.frame();
    B.to(ugBatch("vault"));
    B.occ = 0;
    stairs(-2.55, 0, 0, 1.1, 4.5, floorOffsetY, T.levels[0]!, {
      open: "R",
      c: 0x5d5f6c,
    });

    T.frame();
    B.to(ugBatch("vault"));
    B.occ = 0;
    B.push(0, floorOffsetY, 0, 0);
    addHearthstoneCradle();
    addCandleStand();
    markInvisibleHatSpot(BOOKSHELF_WALL);
    addVaultFurnishings(BOOKSHELF_WALL);
    addRunePlaques(BOOKSHELF_WALL);

    const [cageX, cageZ] = vaultWallSpot(3, 0.95);
    cage(cageX, cageZ, 0.62, 1.75);
    UGP.imp = T.localY(cageX, floorOffsetY, cageZ);

    rug(0.75, 0.2, 0, 3.3, 3.3, 0x2a1e3a);
    const [sconceX, sconceZ, sconceAngle] = vaultWallSpot(6, 0.15);
    torchSconce(sconceX, 1.6, sconceZ, sconceAngle + PI, {
      color: 0x8a6aff,
      int: 3,
    });
    B.pop();
  });
}
