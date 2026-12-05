import { AMBER, GM, GM_D, GM_L, TRACK, type Team } from "../model-kit";
import { type AddPart, lamp, pb } from "./kit";

const HALF = Math.PI / 2;

/** The torso's inner frame: spine, ribs, corner posts, the shoulder yoke and a glowing reactor in its cage. */
export function addFrame(add: AddPart): void {
  const b = pb();
  b.block(0.24, 0.7, 0.24, [0, 0.36, 0.06], GM_D, { bevel: 0.03 });
  for (const y of [0.22, 0.4, 0.58])
    for (const z of [-0.22, 0.3]) b.box(0.86, 0.05, 0.05, [0, y, z], TRACK);
  for (const x of [-0.42, 0.42])
    for (const z of [-0.22, 0.3]) b.box(0.05, 0.62, 0.05, [x, 0.36, z], GM_D);
  b.box(1.36, 0.1, 0.12, [0, 0.66, 0.04], GM_D);
  b.cyl(0.13, 0.13, 0.26, 10, [0, 0.42, -0.06], AMBER, { glow: 0.85 });
  for (const y of [0.32, 0.52])
    b.torus(0.15, 0.025, [0, y, -0.06], GM_D, { rot: [HALF, 0, 0], seg: 12 });
  add("torso", "frame", b);
}

/** Armour: abdomen, a chest widening to the shoulders, a sloped glacis with lamps, the shoulder housing, back vents. */
export function addPlates(add: AddPart): void {
  const b = pb();
  b.block(0.62, 0.26, 0.54, [0, 0.13, 0.04], GM, { bevel: 0.04 });
  b.block(1.1, 0.48, 0.8, [0, 0.5, 0.04], GM, { taper: -0.1, bevel: 0.06 });
  b.block(0.86, 0.34, 0.1, [0, 0.46, -0.37], GM_L, {
    rot: [0.32, 0, 0],
    bevel: 0.03,
    edge: 1.4,
  });
  b.block(1.28, 0.16, 0.44, [0, 0.66, 0.06], GM, { bevel: 0.04, edge: 1.35 });
  for (let i = 0; i < 4; i++)
    b.box(0.6, 0.035, 0.03, [0, 0.36 + i * 0.07, 0.455], TRACK);
  lamp(b, [0.3, 0.36, -0.44], 0.04);
  lamp(b, [-0.3, 0.36, -0.44], 0.04);
  add("torso", "plates", b);
}

/** Team panels: the deck plate on top, stripes down the glacis, a cap over the back. */
export function addPanels(t: Team, add: AddPart): void {
  const b = pb();
  b.block(0.64, 0.04, 0.46, [0, 0.76, 0.1], t.main, {
    bevel: 0.015,
    edge: 1.45,
  });
  for (const sx of [-1, 1])
    b.block(0.2, 0.035, 0.26, [sx * 0.27, 0.5, -0.43], t.main, {
      rot: [0.32 - HALF, 0, 0],
      bevel: 0.01,
      edge: 1.3,
    });
  b.block(0.5, 0.04, 0.12, [0, 0.66, 0.47], t.main, { bevel: 0.012 });
  add("torso", "panels", b);
}

/** Head: a squat armoured helm between the shoulders, a dark brow, a team crest, the eye socket. */
export function addHead(t: Team, add: AddPart): void {
  const b = pb();
  b.block(0.36, 0.26, 0.34, [0, 0.12, 0], GM_L, {
    taper: 0.18,
    bevel: 0.04,
    edge: 1.35,
  });
  b.block(0.4, 0.06, 0.14, [0, 0.23, -0.12], GM_D, {
    rot: [-0.35, 0, 0],
    bevel: 0.015,
  });
  b.pairBlock(0.07, 0.18, 0.28, [0.2, 0.09, 0.0], GM, { bevel: 0.02 });
  b.box(0.07, 0.04, 0.3, [0, 0.27, 0.02], t.main);
  b.cyl(0.012, 0.012, 0.22, 4, [0.13, 0.33, 0.1], GM_D);
  lamp(b, [0.13, 0.45, 0.1], 0.03);
  b.drum(0.105, 0.095, 0.07, 10, [0, 0.11, -0.17], GM_D, {
    rot: [-HALF, 0, 0],
    bevel: 0.015,
  });
  add("head", "head", b);
}

/** The eye: lit (the laser), dark (its glow is baked: two meshes) or pink (Robot Love). */
export function addEyes(add: AddPart): void {
  let b = pb();
  b.sphere(0.072, [0, 0.11, -0.2], AMBER, {
    glow: 1,
    w: 10,
    h: 6,
    scale: [1, 1, 0.6],
  });
  b.sphere(0.032, [0, 0.11, -0.236], 0xfff0c8, { glow: 1, w: 6, h: 4 });
  add("head", "eyeLit", b);
  b = pb();
  b.sphere(0.072, [0, 0.11, -0.2], 0x25292e, {
    w: 10,
    h: 6,
    scale: [1, 1, 0.6],
  });
  b.sphere(0.03, [0, 0.11, -0.234], 0x3a2a1c, { w: 6, h: 4 });
  add("head", "eyeDark", b);
  b = pb();
  b.sphere(0.072, [0, 0.11, -0.2], 0xff5fa2, {
    glow: 1,
    w: 10,
    h: 6,
    scale: [1, 1, 0.6],
  });
  b.sphere(0.032, [0, 0.11, -0.236], 0xffd0e6, { glow: 1, w: 6, h: 4 });
  add("head", "eyeLove", b);
}
