// Ducks hang from this point at the water line; the rest sits below the strip.
export const DUCK_ORIGIN_Y = 0.9;
export const FONT = '"Kenney Future", "Trebuchet MS", sans-serif';

// Draw order from the back of the booth to the player. Lane k's layers sit at
// laneDepth(k) + offset: its ducks' shadows on the strip behind, the ducks, then
// the strip, whose texture carries its own shadow onto those ducks.
export const DEPTH = {
  backdrop: 0,
  clouds: 1,
  counter: 20,
  curtains: 21,
  bulbs: 22,
  paint: 40,
  tray: 48,
  hud: 50,
  crosshair: 60,
  float: 65,
  banner: 70,
  panel: 90,
  panelContent: 95,
  button: 100,
} as const;
export const LANE = { duckShadow: 0, duck: 1, sign: 1.2, strip: 2 } as const;
export const laneDepth = (k: number) => 10 + 3 * k;
