// The inn's cellar. Props use cellar-local coordinates; `ceilingHeight` is the cellar's height.
import type { CoreVec3 } from "../../core/shared.js";
import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl } from "../../core/geometry/primitives.js";
import { colBox } from "../../core/physics.js";
import { MET, WOOD, candle } from "../../props/context.js";
import { table } from "../../props/furniture.js";
import { bottle, mug, wallShelf } from "../../props/tableware.js";
import { barrel, crate, rug, sack } from "../../props/interior-fixtures.js";
import { wallLantern } from "../../props/lights-plants.js";
import type { Building } from "../../core/geometry/building-state.js";
import { stairs } from "../../build/stairs-fixtures.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import { UGP, ugBatch } from "../state.js";
import { ugIn } from "../props/scope.js";
import { barrelRack, hangingMeat, wineRack } from "../props/storage.js";
import { cobweb } from "../props/cave.js";
import { shelfUnit } from "../../village/room-props.js";

function addCellarPillars(ceilingHeight: number): void {
  for (const [x, z] of [
    [-2.6, 0.3],
    [2.3, 0.3],
  ]) {
    box(x, 0, z, 0.66, ceilingHeight, 0.66, 0x8a8070, PAT.STONE, { occ: 1 });
    box(x, ceilingHeight - 0.3, z, 0.86, 0.3, 0.86, 0x7a7062, PAT.STONE, {
      occ: 1,
    });
    box(x, 0, z, 0.86, 0.25, 0.86, 0x7a7062, PAT.STONE, { occ: 0 });
    colBox(x, z, 0.7, 0.7, 0, ceilingHeight);
    wallLantern(x, 1.75, z + 0.33, 0, { night: 0, int: 4.5, range: 8 });
  }
}

// Barrels on the north wall, wine on the west wall either side of the old door.
function addCellarRacks(): void {
  barrelRack(-4.65, -4.1, 0, 3, 2);
  barrelRack(-1.85, -4.1, 0, 3, 2);
  wineRack(-6.32, -2.75, PI / 2, 2.2, 2.3);
  wineRack(-6.32, 2.75, PI / 2, 2.2, 2.3);
}

// The wine rack that hides the tunnel, swung open on its hinge.
function addSecretWineRack(): void {
  const hingeX = -6.32;
  const hingeZ = 1.3;
  const openAngle = PI / 2 - 1.3;
  const rackOffset = 1.1;
  wineRack(
    hingeX + rackOffset * Math.cos(openAngle),
    hingeZ - rackOffset * Math.sin(openAngle),
    openAngle,
    2.2,
    2.3,
    { empty: 0.5 },
  );
  box(hingeX, 0, hingeZ, 0.12, 2.3, 0.12, MET.iron, PAT.METAL);
}

// Kegs and casks in the east end, crates under the high end of the stair.
function addCellarStorage(): void {
  barrel(5.85, 1.1, { h: 1.25, r: 0.52 });
  barrel(5.85, 2.55, { h: 1.25, r: 0.52 });
  barrel(4.65, 3.45, { h: 0.9, r: 0.36 });
  for (const z of [1.1, 2.55])
    box(5.3, 0.55, z, 0.12, 0.1, 0.1, MET.brass, PAT.METAL);
  crate(4.55, -4.15, 0.2, 0.62);
  crate(5.35, -4.05, -0.25, 0.55);
  crate(5.0, -4.1, 0.5, 0.42, { y: 0.62, nocol: true });
}

function addCellarShelvesAndSacks(): void {
  shelfUnit(-3.6, 3.78, PI, 2.2, 2.0);
  shelfUnit(-1.1, 3.78, PI, 2.0, 2.0);
  wallShelf(2.1, 1.25, 3.95, PI, 1.6, "jars");
  for (let i = 0; i < 4; i++) {
    cyl(1.5 + i * 0.4, 1.29, 3.95, 0.16, 0.16, 0.12, 12, 0xe0b84a, PAT.NOISE);
  }
  sack(3.3, 3.62);
  sack(3.85, 3.35, 1.0, 0xb8a47a);
  sack(3.55, 2.85, 2.0);
  sack(3.0, 3.1, 0.4, 0xd8ccb0);
}

function addCellarmansTable(): void {
  table(1.6, 1.9, 0, 1.7, 0.8, { c: WOOD.dark });
  candle(1.1, 0.79, 1.75, { light: true, int: 2.2, range: 5 });
  box(1.75, 0.79, 1.95, 0.42, 0.06, 0.3, 0x6a2a1a, PAT.NOISE, { ry: 0.2 });
  box(1.75, 0.85, 1.95, 0.4, 0.01, 0.28, 0xefe4c8, 0, { ry: 0.2 });
  mug(2.2, 0.79, 1.7);
  bottle(2.05, 0.79, 2.15, 0x2a3f1a);
}

// A mousetrap baited with cheese, cobwebs in the corners and a rug under the table.
function addCellarDetails(ceilingHeight: number): void {
  hangingMeat(-2.2, ceilingHeight - 0.12, 2.4, 4);
  hangingMeat(-0.1, ceilingHeight - 0.12, -1.2, 3, 0.3);
  box(-5.1, 0, 0.1, 0.25, 0.03, 0.12, WOOD.light, PAT.PLANK);
  box(-5.1, 0.03, 0.1, 0.22, 0.02, 0.02, MET.steel);
  box(-5.0, 0.03, 0.12, 0.06, 0.05, 0.05, 0xe0b84a);
  cobweb(-6.55, ceilingHeight - 0.1, -4.65, PI / 4, 1.1);
  cobweb(6.55, ceilingHeight - 0.1, 4.05, -PI * 0.75, 0.9);
  cobweb(-6.55, ceilingHeight - 0.1, 4.05, PI * 0.75, 0.8);
  rug(0.1, -0.9, 0, 1.4, 2.6, 0x5a3a2a);
}

export function dressCellar(I: Building, P: number, CY: number, CC: number) {
  const ceilingHeight = CC - CY;
  const cellarOffsetY = CY - P;

  ugIn("cellar", () => {
    // Stairs down from the taproom are built in the inn's own frame.
    I.frame();
    B.to(ugBatch("cellar"));
    B.occ = 0;
    stairs(3.2, -4.02, PI / 2, 1.35, 4.4, cellarOffsetY, I.levels[0], {
      open: "L",
      c: WOOD.mid,
    });

    I.frame();
    B.to(ugBatch("cellar"));
    B.occ = 0;
    B.push(0, cellarOffsetY, 0, 0);
    addCellarPillars(ceilingHeight);
    addCellarRacks();
    addSecretWineRack();
    addCellarStorage();
    addCellarShelvesAndSacks();
    addCellarmansTable();
    addCellarDetails(ceilingHeight);
    B.pop();
  });

  UGP.dunstan = I.localY(-3.3, cellarOffsetY, -2.55);
  const ratSpots = [
    [-5.7, -2.7],
    [-5.7, -0.7],
    [-4.2, 3.3],
    [0.6, 3.35],
  ] as RegionPoint[];
  UGP.cellarRats = ratSpots.map((spot): CoreVec3 => {
    const [x, z] = I.local(spot[0], spot[1]);
    return [x, z, CY];
  });
}
