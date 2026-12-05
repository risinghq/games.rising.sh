import type { State } from "../../sim/types.js";

// Weekend walkers move once a tick (6 times a real second at 1x). Drawn where the sim put them they lurch, and eased
// after it they pulse, so each one glides at constant speed instead: from where the previous tick put it to where the
// latest one did, over the tick the clock is now running (s.clock.acc, 0..1). One tick behind and smooth at any speed
// or frame rate; a jump further than `snap` units (a teleport) snaps.
export const tickKey = (s: State) => s.clock.day * 2000 + s.clock.minute;
/** The state one walker keeps between frames; see glide. */
export class Glider {
  key: number | undefined = undefined;
  tx = 0;
  tz = 0;
  fx = 0;
  fz = 0;
  x = 0;
  z = 0;
}
export function glide(
  g: Glider,
  x: number,
  z: number,
  key: number,
  acc: number,
  snap = 3,
) {
  if (g.key !== key) {
    const far = g.key === undefined || Math.hypot(x - g.tx, z - g.tz) > snap;
    g.fx = far ? x : g.tx;
    g.fz = far ? z : g.tz;
    g.key = key;
  }
  g.tx = x;
  g.tz = z;
  const k = acc < 0 ? 0 : acc > 1 ? 1 : acc;
  g.x = g.fx + (g.tx - g.fx) * k;
  g.z = g.fz + (g.tz - g.fz) * k;
  return g;
}
// Game seconds that passed this frame on a weekend day: the ticks the clock ran / ticks a second, so 2x is twice the
// real frame, bullet time half and a pause (or held dialogue) nothing. Everything the renderer moves on its own (kids
// scampering, Biscuit bounding, Pamela trotting) caps its speed per game second, so 2x is exactly twice as brisk for
// everyone and nobody falls behind. Real seconds on other days, and across a load, a jump or a new day.
export function gameDt(st: { t?: number }, s: State, dt: number, tps: number) {
  const c = s?.clock;
  if (!c || c.phase !== "october" || c.sub === "weekday") {
    st.t = undefined;
    return dt;
  }
  const t = tickKey(s) + (c.acc || 0),
    last = st.t;
  st.t = t;
  return last === undefined || t < last || t - last > tps
    ? dt
    : (t - last) / tps;
}
