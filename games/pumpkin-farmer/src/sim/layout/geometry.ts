// The tile and the patch's rows.

export interface Pt {
  x: number;
  z: number;
}
export interface PathNode extends Pt {
  id: string;
}

export const TILE = { half: 20, landE: 8.5, shoreE: 11.5 };

// ---------------------------------------------------------------- the patch
// Seven rows, one variety and one planting date each. Row 0 (z = -1) is the front of the store,
// nearest the lane, the gate and the stand. Rows 0-3 are tilled in year 1, rows 4-6 start as bramble.
export const ROWS = { count: 7, x0: -9.6, x1: 6.6, half: 0.95 };
export const rowZ = (r: number) => -1 + 2 * r;
// families pick from the aisle in front of a row (row 0's "aisle" is the headland inside the gate)
export const aisleZ = (r: number) => rowZ(r) - 1;
export const PICK_X = [-8, -5, -2, 1, 4] as const;
export const pickSpot = (r: number, k: number): Pt => ({
  x: PICK_X[((k % PICK_X.length) + PICK_X.length) % PICK_X.length] ?? PICK_X[0],
  z: aisleZ(r),
});
export const rowAt = (x: number, z: number) => {
  if (x < ROWS.x0 || x > ROWS.x1) return -1;
  const r = Math.round((z + 1) / 2);
  return r >= 0 && r < ROWS.count && Math.abs(z - rowZ(r)) < ROWS.half ? r : -1;
};
