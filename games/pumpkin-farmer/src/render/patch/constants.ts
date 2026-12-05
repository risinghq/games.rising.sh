import { ROWS } from "../../sim/layout.js";
import { T } from "../../sim/tuning.js";
import { own } from "../../sim/util.js";

export const N = ROWS.count;
export const SLOTS = {
  large: T.patch.display.large,
  mini: T.patch.display.mini,
};
export type SlotKind = keyof typeof SLOTS;

// a bramble row's lumps span x -9.2 .. 5.8 (+ a little)
export const BRAM_W = -9.8,
  BRAM_E = 6.6;
export const LEAF_X = 38,
  LEAVES = LEAF_X * 2,
  VINES = 16,
  BLOOMS = 8,
  BUGS = 14,
  ROT = 10,
  BRAM = 18,
  CANES = 16,
  BERRIES = 10;
export const PILE = 18,
  JARS = 12,
  SWARM = 28,
  VLEAVES = 9;
// bugs in a hunt's close-up are drawn this much bigger
export const HUNT_SCALE = 1.4;
export const LEAF_COLS = [0x7d9a6a, 0x6b8a5c, 0x8fa877, 0x78935f, 0x9aae7c];

export const VT = T.varieties;
export const yieldOf = (v: string | null) => own(VT, v ?? "")?.fruit ?? 80;
export const dtmOf = (v: string) => own(VT, v)?.dtm ?? 90;
