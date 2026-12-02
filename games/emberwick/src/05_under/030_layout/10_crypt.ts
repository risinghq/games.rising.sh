// ---- the founders' barrow: a stair down under the mound, two niches of bones, Ada's chamber ----

const CRYPT_DOOR_DROP = 0.05;
const CRYPT_STAIR_DROP = 1.3;
const CRYPT_SEALED_MARGIN = 0.35;

const CRYPT_DOORWAY_HALF_LENGTH = 1.2;
const CRYPT_DOORWAY_WIDTH = 2.4;
const CRYPT_DOORWAY_HEIGHT = 2.9;
const CRYPT_DOORWAY_WALL = 0.5;
const CRYPT_PASSAGE_STAIR_END = 3.4;
const CRYPT_PASSAGE_END = 7.7;
const CRYPT_PASSAGE_WIDTH = 2.3;
const CRYPT_PASSAGE_HEIGHT = 2.7;

const CRYPT_NICHE_X = 5.0;
const CRYPT_NICHE_Z = 2.25;
const CRYPT_NICHE_WIDTH = 1.7;
const CRYPT_NICHE_DEPTH = 2.3;
const CRYPT_NICHE_HEIGHT = 2.4;
const CRYPT_NICHE_LIFT = 0.008;

const CRYPT_CHAMBER_X = 10.9;
const CRYPT_CHAMBER_RADIUS = 3.6;
const CRYPT_CHAMBER_SIDES = 8;
const CRYPT_CHAMBER_HEIGHT = 3.1;
const CRYPT_CHAMBER_LIFT = 0.012;

const STONE_PALE = 0x8a887e;

// Regions only; dressCrypt furnishes them later.
function cryptRegions() {
  const door = SITES.barrowDoor;
  if (!door) return;
  const entryY = door.y - CRYPT_DOOR_DROP;
  const floorY = entryY - CRYPT_STAIR_DROP;
  const dx = door.x,
    dz = door.z;
  UGP.crypt = { y0: entryY, yL: floorY, dx, dz };
  const crypt = { style: UGS.crypt, zone: "crypt" };

  // the doorway between the standing stones, still open to the sky
  ugSeg(
    [dx + CRYPT_DOORWAY_HALF_LENGTH, dz],
    [dx - CRYPT_DOORWAY_HALF_LENGTH, dz],
    CRYPT_DOORWAY_WIDTH,
    entryY,
    entryY,
    {
      h: CRYPT_DOORWAY_HEIGHT,
      style: UGS.crypt,
      zone: null,
      batch: "crypt",
      openAt: [[dx + CRYPT_DOORWAY_HALF_LENGTH, dz]],
      T: CRYPT_DOORWAY_WALL,
      lift: -0.004,
    },
  );
  // the passage: a short stair down, then level under the mound
  ugCorridor(
    [
      [dx - CRYPT_DOORWAY_HALF_LENGTH, dz],
      [dx - CRYPT_PASSAGE_STAIR_END, dz],
      [dx - CRYPT_PASSAGE_END, dz],
    ],
    [entryY, floorY, floorY],
    CRYPT_PASSAGE_WIDTH,
    { h: CRYPT_PASSAGE_HEIGHT, ...crypt, stairs: [0] },
  );
  for (const side of [-1, 1]) {
    ugRect(dx - CRYPT_NICHE_X, dz + side * CRYPT_NICHE_Z, CRYPT_NICHE_WIDTH, CRYPT_NICHE_DEPTH, {
      y: floorY,
      h: CRYPT_NICHE_HEIGHT,
      ...crypt,
      lift: CRYPT_NICHE_LIFT,
    });
  }
  // the founders' chamber
  const cx = dx - CRYPT_CHAMBER_X;
  const corners: RegionPoint[] = [];
  for (let k = 0; k < CRYPT_CHAMBER_SIDES; k++) {
    const a = PI / CRYPT_CHAMBER_SIDES + (k * PI) / (CRYPT_CHAMBER_SIDES / 2);
    corners.push([
      cx + Math.cos(a) * CRYPT_CHAMBER_RADIUS,
      dz + Math.sin(a) * CRYPT_CHAMBER_RADIUS,
    ]);
  }
  ugRegion({
    pts: corners,
    y: floorY,
    h: CRYPT_CHAMBER_HEIGHT,
    ...crypt,
    lift: CRYPT_CHAMBER_LIFT,
  });
  UGP.cryptC = { x: cx, z: dz, y: floorY };
  // sealed until the stones open the door, and never a hole in the mound for anyone walking on top of it
  for (const r of UGR) {
    if (r.zone === "crypt" || r.batch === "crypt")
      addCarve(r.pts, { maxY: entryY + CRYPT_SEALED_MARGIN, when: () => !!G.flags.slabOpen });
  }
}

// ---- furnishing ----

const SCONCE_LIGHT = {
  s: 0.42,
  lit: true,
  ug: true,
  zone: "crypt",
  int: 3.2,
  range: 7,
  label: "a ghost-light",
};
const SCONCE_BOWL_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.06, 0.0],
  [0.12, 0.1],
  [0.11, 0.13],
  [0.001, 0.06],
];
const SCONCE_BOWL_SIDES = 8;

function ghostSconce(id: string, x: number, y: number, z: number, facing: number) {
  B.push(x, y, z, facing);
  box(0, -0.2, 0.03, 0.12, 0.42, 0.06, MET.iron, PAT.METAL);
  B.push(0, 0.05, 0.14, 0);
  lathe(0, 0, 0, SCONCE_BOWL_PROFILE, SCONCE_BOWL_SIDES, MET.iron, PAT.METAL);
  B.pop();
  const flame = B.wp(0, 0.18, 0.14);
  B.pop();
  return kfire(id, "ghost", flame.x, flame.y, flame.z, SCONCE_LIGHT);
}

const CRYPT_LINTEL_X = 1.25;
const CRYPT_LINTEL_RISE = 2.35;
const CRYPT_SCONCE_HEIGHT = 1.7;
const CRYPT_SCONCE_OFFSET_Z = 1.12;
const CRYPT_SCONCE_X = [3.9, 6.4];

const NICHE_SHELF_HEIGHTS = [0.45, 1.25];
const NICHE_SHELF = { width: 1.5, thickness: 0.08, depth: 0.5 };
const NICHE_SHELF_SLOTS = 3;
const NICHE_SLOT_FIRST_X = 5.55;
const NICHE_SLOT_SPACING = 0.55;
const NICHE_CENTER_OFFSET_Z = 3.25;
const NICHE_BONES_OFFSET_Z = 2.6;
const NICHE_SKULL_CHANCE = 0.5;
const URN_COLORS = [0x8a6a4a, 0x6a5a4a, 0x9a8a6a];
const URN_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.1, 0],
  [0.14, 0.12],
  [0.1, 0.26],
  [0.07, 0.3],
  [0.001, 0.3],
];
const URN_SIDES = 9;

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

const PLAQUE_COUNT = 7;
const PLAQUE_ARC_START = PI * 0.62;
const PLAQUE_ARC_SPAN = PI * 0.76;
const PLAQUE_RADIUS = 3.35;
const PLAQUE_HEIGHT = 1.5;

const TOMB_STONE = 0xa09e90;
const TOMB_LID_STONE = 0x8e8c80;
const EFFIGY_STONE = 0xb0ae9e;
const TOMB_LEG_OFFSETS: [number, number][] = [
  [-1.35, -0.7],
  [-1.35, 0.7],
  [1.35, -0.7],
  [1.35, 0.7],
];
const TOMB_CANDLE_WAX = 0xf1e4c0;
const RUBBLE_COLOR = 0x7a786c;

const CANDLE_LIGHT = {
  s: 0.6,
  lit: false,
  ug: true,
  zone: "crypt",
  int: 4,
  range: 8,
  label: "the founders’ candles",
  locked: "slabOpen",
};
const CANDLES_OFFSET_X = 1.62;
const CANDLES_HEIGHT = 0.55;
const TOMB_GLOW_HEIGHT = 2.6;
const TOMB_GLOW = { color: 0x8ab0d8, int: 1.2, range: 7, flick: 0.03, glow: 0, prio: 0 };
const COBWEB = { x: 7.4, rise: 2.5, z: 1.1, spin: -PI / 4, size: 0.8 };

const FAKE_WALL_X = 6.95;
const FAKE_WALL = { sink: 0.05, thickness: 0.55, height: 2.75, length: 2.5, color: 0x9a988a };
const FAKE_WALL_CRACKS = {
  count: 5,
  color: 0x7a786c,
  first: 0.3,
  spacing: 0.5,
  spread: 0.8,
  length: { min: 0.3, max: 0.8 },
};
const FAKE_WALL_MATERIAL_FLAG = 200;
const FAKE_WALL_COLLISION = { radius: 0.3, halfLength: 1.25, bottom: 0.5, top: 2.7 };

function dressCrypt() {
  const door = SITES.barrowDoor;
  if (!door || !UGP.crypt) return;
  const { yL: floorY } = UGP.crypt;
  const dx = door.x,
    dz = door.z;
  const chamber = UGP.cryptC;
  ugIn("crypt", () => {
    B.reset();
    B.to(ugBatch("crypt"));
    B.occ = 0;
    // lintel stones over the inner end of the doorway
    box(dx - CRYPT_LINTEL_X, door.y + CRYPT_LINTEL_RISE, dz, 0.6, 0.5, 3.0, STONE_PALE, PAT.STONE);
    ghostSconce(
      "crypt0",
      dx - CRYPT_SCONCE_X[0],
      floorY + CRYPT_SCONCE_HEIGHT,
      dz - CRYPT_SCONCE_OFFSET_Z,
      0,
    );
    ghostSconce(
      "crypt1",
      dx - CRYPT_SCONCE_X[1],
      floorY + CRYPT_SCONCE_HEIGHT,
      dz + CRYPT_SCONCE_OFFSET_Z,
      PI,
    );
    B.push(0, floorY, 0, 0); // everything below is relative to the crypt floor
    for (const side of [-1, 1]) furnishNiche(dx, dz, side);
    furnishPillars(chamber);
    hangNamePlaques(chamber);
    buildTomb(chamber);
    B.pop();
    lightTomb(chamber, floorY, dx, dz);
  });
  addFalseWall(dx, dz, floorY);
}

// Shelves of bones and the founders' urns. Each slot draws one random number.
function furnishNiche(dx: number, dz: number, side: number) {
  const nicheZ = dz + side * NICHE_CENTER_OFFSET_Z;
  const facing = side > 0 ? PI : 0;
  for (const shelfY of NICHE_SHELF_HEIGHTS) {
    box(
      dx - CRYPT_NICHE_X,
      shelfY,
      nicheZ,
      NICHE_SHELF.width,
      NICHE_SHELF.thickness,
      NICHE_SHELF.depth,
      STONE_PALE,
      PAT.STONE,
    );
    for (let slot = 0; slot < NICHE_SHELF_SLOTS; slot++) {
      const x = dx - NICHE_SLOT_FIRST_X + slot * NICHE_SLOT_SPACING;
      const y = shelfY + NICHE_SHELF.thickness / 2;
      if (R() < NICHE_SKULL_CHANCE) skull(x, y, nicheZ, facing, 1.1);
      else lathe(x, y, nicheZ, URN_PROFILE, URN_SIDES, pick(URN_COLORS), PAT.NOISE);
    }
  }
  bones(dx - CRYPT_NICHE_X, dz + side * NICHE_BONES_OFFSET_Z, 5, 0.9);
}

function furnishPillars(c: { x: number; z: number }) {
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

// The names of the founders, on an arc facing the tomb.
function hangNamePlaques(c: { x: number; z: number }) {
  for (let k = 0; k < PLAQUE_COUNT; k++) {
    const a = PLAQUE_ARC_START + (k / (PLAQUE_COUNT - 1)) * PLAQUE_ARC_SPAN;
    box(
      c.x + Math.cos(a) * PLAQUE_RADIUS,
      PLAQUE_HEIGHT,
      c.z + Math.sin(a) * PLAQUE_RADIUS,
      0.5,
      0.16,
      0.03,
      0xd8d0b0,
      0,
      { ry: -a + PI / 2, em: -0.8, occ: 0 },
    );
  }
}

// Ada's tomb: a stone chest, her effigy holding a lantern to her breast.
function buildTomb(c: { x: number; z: number }) {
  box(c.x, 0, c.z, 2.3, 0.85, 1.05, TOMB_STONE, PAT.STONE);
  box(c.x, 0.85, c.z, 2.45, 0.1, 1.15, TOMB_LID_STONE, PAT.STONE);
  box(c.x - 0.1, 0.95, c.z, 1.6, 0.18, 0.5, EFFIGY_STONE, PAT.STONE);
  ball(c.x + 0.85, 1.08, c.z, 0.16, EFFIGY_STONE, PAT.STONE);
  for (const arm of [-1, 1])
    box(c.x - 0.6, 0.98, c.z + arm * 0.12, 0.9, 0.06, 0.1, EFFIGY_STONE, PAT.STONE);
  box(c.x + 0.25, 1.13, c.z, 0.18, 0.2, 0.18, 0xc0b89a, PAT.STONE);
  colBox(c.x, c.z, 2.5, 1.2, -0.2, 1.2);
  for (const [ox, oz] of TOMB_LEG_OFFSETS) {
    cyl(c.x + ox, 0, c.z + oz, 0.07, 0.09, 0.85, 6, STONE_PALE, PAT.STONE);
    cyl(c.x + ox, 0.85, c.z + oz, 0.03, 0.035, 0.18, 6, TOMB_CANDLE_WAX);
  }
  rubble(c.x - 2.6, c.z + 2.4, 6, 0.5, RUBBLE_COLOR);
  rubble(c.x + 1.2, c.z - 2.9, 5, 0.4, RUBBLE_COLOR);
}

function lightTomb(c: { x: number; z: number }, floorY: number, dx: number, dz: number) {
  const candles = B.wp(c.x - CANDLES_OFFSET_X, floorY + CANDLES_HEIGHT, c.z);
  kfire("ada", "ghost", candles.x, candles.y, candles.z, CANDLE_LIGHT);
  UGP.adaTomb = { x: c.x, z: c.z, y: floorY };
  light(c.x, floorY + TOMB_GLOW_HEIGHT, c.z, TOMB_GLOW);
  cobweb(dx - COBWEB.x, floorY + COBWEB.rise, dz - COBWEB.z, COBWEB.spin, COBWEB.size);
}

// A wall that was never there: built the same as the passage walls, it melts under Reveal.
function addFalseWall(dx: number, dz: number, floorY: number) {
  const x = dx - FAKE_WALL_X;
  const batch = new Batch(true);
  withLocal(() => {
    B.to(batch);
    B.occ = 0;
    box(
      x,
      floorY - FAKE_WALL.sink,
      dz,
      FAKE_WALL.thickness,
      FAKE_WALL.height,
      FAKE_WALL.length,
      FAKE_WALL.color,
      FAKE_WALL_MATERIAL_FLAG + PAT.STONE,
    );
    for (let i = 0; i < FAKE_WALL_CRACKS.count; i++) {
      const crackZ = dz + rnd(-FAKE_WALL_CRACKS.spread, FAKE_WALL_CRACKS.spread);
      const crackLength = rnd(FAKE_WALL_CRACKS.length.min, FAKE_WALL_CRACKS.length.max);
      box(
        x + 0.29,
        floorY + FAKE_WALL_CRACKS.first + i * FAKE_WALL_CRACKS.spacing,
        crackZ,
        0.02,
        0.06,
        crackLength,
        FAKE_WALL_CRACKS.color,
        FAKE_WALL_MATERIAL_FLAG,
        { occ: 0 },
      );
    }
  });
  const mesh = new THREE.Mesh(batch.toGeometry(), UGMAT!);
  mesh.matrixAutoUpdate = false;
  mesh.userData.ug = "crypt";
  mesh.visible = false;
  scene.add(mesh);
  UGM.push(mesh);
  const c = FAKE_WALL_COLLISION;
  const col = addColW(x, dz, c.radius, c.halfLength, 1, 0, floorY - c.bottom, floorY + c.top, "ug");
  UGP.cryptWall = { x, z: dz, y: floorY, mesh, col };
}
