// The smugglers' den and the tunnels that reach it. The seeded RNG calls keep their order.
import * as THREE from "three";
import { PI, lerp, pick, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { Batch } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, sph } from "../../core/geometry/primitives.js";
import { addColW } from "../../core/physics.js";
import { MET, WOOD, candle } from "../../props/context.js";
import { stool, table } from "../../props/furniture.js";
import { bottle, mug } from "../../props/tableware.js";
import { barrel, crate, rug, sack } from "../../props/interior-fixtures.js";
import { wallLantern } from "../../props/lights-plants.js";
import { withLocal } from "../../core/geometry/building-state.js";
import { scene } from "../../world/scene.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import { UGM, UGMAT, UGP, UGR, ugBatch } from "../state.js";
import { ugIn } from "../props/scope.js";
import { postLantern } from "../props/lighting.js";
import { boulder, cobweb, rubble } from "../props/cave.js";
import { BREAKABLES } from "../../magic/magic-types-config.js";

const TUNNEL_LANTERN_MIN_LENGTH = 3.5;

// Slope of the tunnel floor: it climbs 0.35 m between corners A and B, then 0.4 m to corner C.
function tunnelFloorY(fraction: number, leg: "AB" | "BC"): number {
  return leg === "AB"
    ? lerp(UGP.DY, UGP.DY + 0.35, fraction)
    : lerp(UGP.DY + 0.35, UGP.DY + 0.75, fraction);
}

// A point `fraction` along a→b, pushed sideways by `side * distance` (side is -1 or 1).
function pointBesideSegment(
  a: RegionPoint,
  b: RegionPoint,
  fraction: number,
  side: number,
  distance: number,
): RegionPoint {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const normalX = -(b[1] - a[1]) / length;
  const normalZ = (b[0] - a[0]) / length;
  return [
    lerp(a[0], b[0], fraction) + normalX * side * distance,
    lerp(a[1], b[1], fraction) + normalZ * side * distance,
  ];
}

// A card game left mid-hand: table, stools, scattered cards, coins and a candle.
function addDenCardTable(denX: number, denZ: number): void {
  const tableX = denX - 1.0;
  const tableZ = denZ + 1.0;
  table(tableX, tableZ, 0.08, 1.5, 0.9);
  stool(tableX - 0.95, tableZ + 0.1);
  stool(tableX + 0.95, tableZ + 0.05);
  stool(tableX, tableZ + 0.85);
  for (let i = 0; i < 8; i++) {
    box(
      tableX + rnd(-0.55, 0.55),
      0.79,
      tableZ + rnd(-0.3, 0.3),
      0.09,
      0.006,
      0.13,
      pick([0xf4ecd8, 0xe8dcc0, 0xd84a3a]),
      0,
      { ry: rnd(0, 3), occ: 0 },
    );
  }
  for (let i = 0; i < 6; i++) {
    const coinHeight = 0.012 + i * 0.012;
    cyl(
      tableX - 0.3 + rnd(-0.2, 0.2),
      0.79,
      tableZ + 0.15 + rnd(-0.15, 0.15),
      0.035,
      0.035,
      coinHeight,
      7,
      MET.gold,
      PAT.METAL,
    );
  }
  candle(tableX + 0.45, 0.79, tableZ - 0.25, {
    light: true,
    int: 2.6,
    range: 5,
  });
  bottle(tableX - 0.45, 0.79, tableZ + 0.25, 0x3a1a10);
  mug(tableX + 0.3, 0.79, tableZ + 0.3);
}

function addDenStorage(denX: number, denZ: number): void {
  barrel(denX - 2.6, denZ + 2.05);
  barrel(denX - 1.95, denZ + 2.2, { h: 0.7, r: 0.27 });
  crate(denX - 2.6, denZ - 0.35, 0.2, 0.6);
  crate(denX - 2.6, denZ - 0.35, 0.6, 0.45, { y: 0.6, nocol: true });
  crate(denX + 2.5, denZ - 1.95, 0.1, 0.7);
  crate(denX + 1.75, denZ - 2.0, -0.2, 0.5);
  sack(denX + 2.6, denZ - 1.2, 0.3);
}

// A map pinned to the north wall, with red route lines and a marked spot.
function addTunnelMap(denX: number, denZ: number): void {
  const mapX = denX - 1.6;
  const mapY = 1.32;
  box(mapX, 0.9, denZ - 2.56, 1.3, 0.85, 0.02, 0xe8dcb8, PAT.NOISE);
  const routes: [RegionPoint, RegionPoint][] = [
    [
      [-0.5, 0.2],
      [0.4, -0.1],
    ],
    [
      [0.4, -0.1],
      [0.5, 0.3],
    ],
    [
      [-0.1, 0.05],
      [-0.2, -0.3],
    ],
  ];
  for (const [from, to] of routes) {
    const x0 = mapX + from[0];
    const y0 = mapY + from[1];
    const x1 = mapX + to[0];
    const y1 = mapY + to[1];
    box(
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      denZ - 2.54,
      Math.hypot(x1 - x0, y1 - y0),
      0.025,
      0.01,
      0x8a2a1a,
      0,
      { rz: Math.atan2(y1 - y0, x1 - x0), occ: 0 },
    );
  }
  sph(denX - 1.1, 1.62, denZ - 2.53, 0.04, 0xc82a2a, 0, { det: 0, sz: 0.4 });
}

function addDenSleepingCorner(denX: number, denZ: number): void {
  rug(denX + 1.0, denZ + 2.05, 0, 1.9, 0.8, 0x4a3a5a);
  box(denX + 0.3, 0.01, denZ + 2.05, 0.4, 0.14, 0.6, 0xd8ccb0, PAT.NOISE);
  addTunnelMap(denX, denZ);
  postLantern(denX + 1.4, denZ - 0.9, 0.6);
  cobweb(denX + 3.15, 2.8, denZ - 2.55, -PI / 4, 0.9);
}

function dressDen(den: RegionPoint, floorY: number): void {
  const [denX, denZ] = den;
  ugIn("den", () => {
    B.reset();
    B.to(ugBatch("den"));
    B.occ = 0;
    B.push(0, floorY, 0, 0);
    addDenCardTable(denX, denZ);
    addDenStorage(denX, denZ);
    addDenSleepingCorner(denX, denZ);
    B.pop();
  });
}

// One lantern at the middle of each long straight tunnel segment, on its left wall.
function addTunnelLanterns(): void {
  for (const room of UGR) {
    if (room.zone !== "tunnels" || !room.seg || room.stairs) continue;
    const seg = room.seg;
    const length = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    if (length < TUNNEL_LANTERN_MIN_LENGTH) continue;

    const dirX = (seg.b[0] - seg.a[0]) / length;
    const dirZ = (seg.b[1] - seg.a[1]) / length;
    const leftX = -dirZ;
    const leftZ = dirX;
    const wallOffset = seg.w / 2 - 0.05;
    const x = lerp(seg.a[0], seg.b[0], 0.5) + leftX * wallOffset;
    const z = lerp(seg.a[1], seg.b[1], 0.5) + leftZ * wallOffset;
    wallLantern(
      x,
      lerp(seg.ya, seg.yb, 0.5) + 1.85,
      z,
      Math.atan2(-leftX, -leftZ),
      {
        night: 0,
        int: 4,
        range: 8,
      },
    );
  }
}

function addTunnelCargo(
  cornerA: RegionPoint,
  cornerB: RegionPoint,
  cornerC: RegionPoint,
): void {
  const [crateX, crateZ] = pointBesideSegment(cornerA, cornerB, 0.25, 1, 0.75);
  B.push(0, tunnelFloorY(0.25, "AB"), 0, 0);
  crate(crateX, crateZ, 0.3, 0.6);
  crate(crateX + 0.1, crateZ - 0.6, -0.2, 0.45);
  B.pop();

  const [barrelX, barrelZ] = pointBesideSegment(cornerB, cornerC, 0.7, -1, 0.7);
  B.push(0, tunnelFloorY(0.7, "BC"), 0, 0);
  barrel(barrelX, barrelZ);
  B.pop();
}

// Where the north tunnel caved in: a fallen beam and a wall of rubble. A flare shifts it.
function addTunnelCollapse(): void {
  const [x, z] = UGP.collapse;
  const y = tunnelFloorY(0.48, "BC");
  const rubbleBatch = new Batch(true);
  const colliders = [];

  withLocal(() => {
    B.to(rubbleBatch);
    B.occ = 0;
    for (let i = 0; i < 9; i++) {
      sph(
        x + rnd(-1.0, 1.0),
        y + rnd(0.1, 1.4),
        z + rnd(-0.5, 0.5),
        rnd(0.35, 0.6),
        vary(0x6e6458, 0.1),
        PAT.ROCK,
        { det: 1, jit: 0.3, sy: 0.8, occ: 0 },
      );
    }
    rubble(x, z, 18, 1.1, 0x6a5e50);
    B.push(x + 0.2, y + 0.9, z - 0.2, 0.5, 0, 0.35);
    box(0, 0, 0, 2.6, 0.2, 0.2, WOOD.dark, PAT.BARK);
    B.pop();
  });

  const mesh = new THREE.Mesh(rubbleBatch.toGeometry(), UGMAT!);
  mesh.matrixAutoUpdate = false;
  mesh.userData.ug = "tunnels";
  mesh.visible = false;
  scene.add(mesh);
  UGM.push(mesh);

  colliders.push(addColW(x, z, 1.3, 0.6, 1, 0, y - 0.5, y + 2.6, "ug"));
  BREAKABLES.push({
    id: "collapse",
    x,
    z,
    y,
    r: 1.4,
    mesh,
    cols: colliders,
    ug: true,
    broken: false,
  });

  B.push(0, y, 0, 0);
  boulder(x + 1.6, z + 0.9, 0.5, 0x6e6458, { y: 0 });
  B.pop();
}

// The sack the nettle-gatherer left behind.
function addNettleSack(): void {
  const x = -16.4;
  const z = -44.2;
  const y = UGP.DY + 0.75;
  B.push(0, y, 0, 0);
  sack(x + 0.3, z, 0.4, 0x5a4a3a);
  B.pop();
  UGP.nettleSack = { x, z, y };
}

function dressTunnelPassages(
  cornerA: RegionPoint,
  cornerB: RegionPoint,
  cornerC: RegionPoint,
): void {
  ugIn("tunnels", () => {
    B.reset();
    B.to(ugBatch("tunnels"));
    B.occ = 0;
    addTunnelLanterns();
    addTunnelCargo(cornerA, cornerB, cornerC);
    addTunnelCollapse();
    addNettleSack();
    cobweb(cornerB[0] - 1.1, UGP.DY + 2.6, cornerB[1] + 0.4, PI / 2, 0.9);
  });
}

export function dressTunnels(
  den: RegionPoint,
  DY: number,
  cA: RegionPoint,
  cB: RegionPoint,
  cC: RegionPoint,
) {
  dressDen(den, DY);
  dressTunnelPassages(cA, cB, cC);
  UGP.ratRuns = [
    [
      [cA[0], cA[1] - 0.5, UGP.DY],
      [cB[0] - 0.6, cB[1], UGP.DY + 0.35],
    ],
    [
      [-9.6, -21.6, UGP.CY + 0.05],
      [-12.2, -22.4, UGP.CY + 0.12],
    ],
    [
      [-21.4, -28.6, lerp(UGP.DY, UGP.VY, 0.4)],
      [-24.6, -30.6, UGP.VY],
    ],
  ];
}
