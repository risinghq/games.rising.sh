import { PLACES } from '../../sim/layout.js';

export const GIANT_X = PLACES.giant.x;
export const GIANT_Z = PLACES.giant.z;
export const SIGN_X = PLACES.sign.x;
export const SIGN_Z = PLACES.sign.z;

/** Two plots share the corner in year 3. With one plot, her fruit sits at the corner's centre. */
export const PRIMARY_PLOT = { x: GIANT_X + 1.4, z: GIANT_Z - 1.2 };
export const SECONDARY_PLOT = { x: GIANT_X - 1.6, z: GIANT_Z + 1.6 };
