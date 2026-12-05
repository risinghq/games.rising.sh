import { GM, GM_D, GM_L, HAZ, HAZ_D, TRACK, type Team } from "../model-kit";
import { type AddPart, lamp, pb } from "./kit";

/** Scrap in the hopper (the harvester's and Depot's lumps). */
const LUMPS = [0x8a6a3a, 0xb08a4a, 0x6e5a40, 0x9a7a44, 0xc9a65a, 0x7a6448];

/** The scrap hopper on its back: an open bin with a load of scrap, hazard-rimmed, under a hinged lid. */
export function addHopper(t: Team, add: AddPart): void {
  let b = pb();
  b.block(0.6, 0.06, 0.32, [0, 0.03, 0.16], GM_D, { bevel: 0.01 });
  b.block(0.6, 0.4, 0.05, [0, 0.2, 0.3], GM, { bevel: 0.015 });
  b.pairBlock(0.05, 0.4, 0.32, [0.28, 0.2, 0.16], GM, { bevel: 0.015 });
  b.box(0.52, 0.03, 0.26, [0, 0.3, 0.15], 0x141518);
  LUMPS.forEach((col, i) =>
    b.box(0.1, 0.07, 0.09, [-0.2 + i * 0.08, 0.33, 0.1 + (i % 3) * 0.05], col, {
      rot: [i * 0.7, i * 1.3, i * 0.4],
    }),
  );
  for (let i = 0; i < 6; i++)
    b.box(0.1, 0.035, 0.055, [-0.25 + i * 0.1, 0.4, 0.3], i % 2 ? HAZ_D : HAZ);
  add("hopper", "hopper", b);
  b = pb();
  b.block(0.64, 0.04, 0.34, [0, 0.02, -0.16], GM_L, {
    bevel: 0.012,
    edge: 1.35,
  });
  b.box(0.36, 0.012, 0.08, [0, 0.045, -0.2], t.main);
  add("lid", "hopper", b);
}

/** The crane: a lattice boom on a slewing base, a hazard-striped jib, a hook block on its cable. */
export function addCrane(add: AddPart): void {
  let b = pb();
  b.drum(0.08, 0.07, 0.08, 8, [0, 0, 0], GM_D, { bevel: 0.015 });
  b.pair(0.035, 0.9, 0.035, [0.045, 0.45, 0], GM_D);
  for (let i = 0; i < 6; i++)
    b.box(0.12, 0.025, 0.025, [0, 0.1 + i * 0.15, 0], GM);
  b.box(0.12, 0.08, 0.08, [0, 0.9, 0], HAZ);
  add("boom", "crane", b);
  b = pb();
  b.box(0.05, 0.6, 0.05, [0, 0.3, 0], GM_L);
  for (let i = 0; i < 4; i++)
    b.box(0.056, 0.07, 0.056, [0, 0.1 + i * 0.14, 0], i % 2 ? HAZ_D : HAZ);
  b.box(0.08, 0.06, 0.08, [0, 0.6, 0], GM_D);
  lamp(b, [0, 0.64, 0], 0.03);
  add("jib", "crane", b);
  b = pb();
  b.box(0.012, 0.3, 0.012, [0, -0.15, 0], TRACK);
  b.block(0.1, 0.08, 0.08, [0, -0.34, 0], GM_D, { bevel: 0.01 });
  b.box(0.025, 0.06, 0.025, [0, -0.41, 0], HAZ);
  add("hook", "crane", b);
}
