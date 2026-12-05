// Tap zones (design §12).
import { ROWS, rowZ } from "./geometry.js";
import { PLACES } from "./places.js";

// ---------------------------------------------------------------- [growing-year tracks] reserved blocks (plan §6.0)
// [D] poke targets that aren't tap zones yet (corn, dock, sea, cottage, the giant's sign), each >= 44 px at Home zoom
// (plan §3.4): { kind: 'poke', id, circle | rect, priority }. They join ZONES below.
// (Small ones are fine at Home zoom: the nearest box within 24 px of the finger wins, so each is at least 48 px wide.)
/** A tap zone in XZ: a circle [x, z, r] or a rectangle [x0, z0, x1, z1], with an optional height range [y0, y1]. */
export type Zone = {
  kind: string;
  id: string | number;
  y?: [number, number];
  priority?: number;
  enabled?: boolean;
} & (
  | { circle: [number, number, number]; rect?: undefined }
  | { rect: [number, number, number, number]; circle?: undefined }
);

export const POKE_ZONES: Zone[] = [
  { kind: "poke", id: "corn", rect: [0.3, -19.8, 8.3, -7.4], priority: 1 }, // the maze
  { kind: "poke", id: "dock", rect: [9.8, 5.35, 16.4, 6.65], priority: 3 },
  { kind: "poke", id: "sea", rect: [11.6, -11, 20, 20], priority: 0 }, // the boat, dock and whale win over it
  {
    kind: "poke",
    id: "cottage",
    rect: [12.7, -19.2, 15.1, -17.2],
    priority: 3,
  }, // the keeper's cottage on the bluff
  {
    kind: "poke",
    id: "sign",
    circle: [PLACES.sign.x, PLACES.sign.z, 0.7],
    priority: 4,
  },
];
// [A] where each visitor comes onto the farm and leaves it (plan §3.2): { [visitor]: { from: { x, z }, to: { x, z } } }, plus
// the few spots they visit that aren't PLACES yet (Gran's washing line by the cottage, the beach nap, the giant's warm side)
export const MISCHIEF_ENTRY = {
  pamela: { from: { x: -6.5, z: 20.5 }, to: { x: -6.5, z: 20.5 } }, // hops the north fence from next door
  possum: { from: { x: 2.6, z: -8.2 }, to: { x: 2.6, z: -8.2 } }, // out of the corn (HIDEOUTS.mazeEdge)
  seal: { from: { x: 13.6, z: 4.2 }, to: { x: 13.6, z: 4.2 } }, // up out of the sea lane (PLACES.sea)
  otter: { from: { x: 17.5, z: 3.5 }, to: { x: 17.5, z: -1.5 } }, // floats in with the tide, and out again
  skunks: { from: { x: -19.6, z: 6.0 }, to: { x: -19.6, z: 6.0 } }, // single file, through the west fence
  spots: {
    washing: { x: -12.6, z: -9.2 },
    beach: { x: 10.3, z: 0.6 },
    cove: { x: 13.2, z: 1.6 },
    giantSide: { x: -12.9, z: 7.4 },
    sail: { x: -13.3, z: 10.9 },
    bramble: { x: -3.8, z: 6.1 }, // Biscuit's dig: Row 5's bramble, clear of the scarecrow
  },
};

// ---------------------------------------------------------------- tap zones (design §12)
// Analytic hitboxes in XZ. Higher priority wins when several are within reach. (The Weighmaster's toy hitbox
// is added by render/cast.js only while he is on the farm: weigh-off day.)
const rowZone = (r: number): Zone => ({
  kind: "row",
  id: r,
  rect: [ROWS.x0, rowZ(r) - ROWS.half, ROWS.x1, rowZ(r) + ROWS.half],
  priority: 1,
});
export const ZONES: Zone[] = [
  { kind: "giant", id: "giant", circle: [-15.5, 9, 3.4], priority: 3 },
  { kind: "stand", id: "stand", rect: [-6.8, -8.6, -3.2, -6.0], priority: 3 },
  { kind: "barn", id: "barn", rect: [-17.6, -17.1, -10.4, -10.9], priority: 2 },
  { kind: "hives", id: "hives", rect: [-9.4, -17, -0.2, -15.5], priority: 2 },
  { kind: "lot", id: "lot", rect: [-20, -7.8, -16, -3], priority: 2 },
  { kind: "scale", id: "scale", rect: [-18.4, 15.2, -12, 19.5], priority: 2 },
  { kind: "toy", id: "lighthouse", circle: [16.6, -16.2, 1.5], priority: 4 },
  { kind: "toy", id: "scarecrow", circle: [-1.6, 6, 0.6], priority: 4 },
  { kind: "toy", id: "boat", circle: [14.6, 8, 1.0], priority: 4 },
  ...Array.from({ length: 7 }, (_, r) => rowZone(r)),
  ...POKE_ZONES,
];
