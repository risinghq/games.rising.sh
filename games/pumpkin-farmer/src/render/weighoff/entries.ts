import { lerp, damp } from "../kit.js";
import type { State } from "../../sim/types.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { WeighoffCtx, Part } from "./context.js";
import type { FruitFactory } from "./fruit.js";
import type { createLift } from "./lift.js";
import { LIFT, PALLET, SC, TOP, YAW } from "./constants.js";

const FRUITS = 2; // a second plot grows a second entry
const AT_LIFT = ["dawn", "arrive", "welcome", "lift"];

/** Your own giants: waiting at the lift spot, carried to the scale, weighed, then back on their pallets. */
export function createYourEntries(
  { K }: WeighoffCtx,
  fruit: FruitFactory,
  lift: ReturnType<typeof createLift>,
) {
  const fruits = Array.from({ length: FRUITS }, () => fruit.make());

  function sync(s: State, st: WeighoffStep, dt: number, t: number) {
    const k = st.k,
      entries = (s.weighoff.entries || []).filter((e) => e.you);
    fruits.forEach((F, i) => {
      const e = entries[i],
        p = e ? s.giant && (e.plot === 2 ? s.giant.plot2 : s.giant) : null;
      F.g.visible = !!p && !!k && k !== "eve" && k !== "watch";
      if (!F.g.visible || !e) return;
      fruit.dress(F, p, e.est);
      const pal = PALLET(e.pallet),
        mine = "id" in st && st.id === e.id;
      let want: { x: number; z: number; y: number; hop?: number };
      if (st.k === "lift" && mine) want = lift.position();
      else if ((st.k === "inspect" || st.k === "weigh") && mine)
        want = { x: SC.x, z: SC.z, y: TOP };
      else if (!lift.lifted.has(e.id) && AT_LIFT.includes(k))
        want = { x: LIFT.x + (i ? 2.2 : 0), z: LIFT.z - (i ? 0.6 : 0), y: 0 };
      else want = { x: pal.x, z: pal.z, y: 0.18 };
      if (F.place == null) {
        F.x = want.x;
        F.z = want.z;
        F.y = want.y;
        F.place = 1;
      }
      const kk = st.k === "lift" && mine ? damp(dt, 6) : damp(dt, 3);
      F.x = lerp(F.x, want.x, kk);
      F.z = lerp(F.z, want.z, kk);
      F.y = lerp(F.y, want.y + (want.hop || 0), kk * 1.5);
      F.g.position.set(F.x, F.y, F.z);
      F.g.rotation.y = YAW;
      F.shake = Math.max(0, F.shake - dt * 2.2);
      F.tilt.rotation.z = Math.sin(t * 38) * 0.06 * F.shake;
      F.tilt.rotation.x = Math.sin(t * 29) * 0.04 * F.shake;
    });
  }

  return {
    fruits,
    sync,
    /** A new day: each fruit appears at its first spot instead of gliding from yesterday's. */
    newDay() {
      for (const F of fruits) F.place = null;
    },
    shake(amount: number) {
      for (const F of fruits) F.shake = amount;
    },
    kickUpDust() {
      for (const F of fruits)
        if (F.g.visible)
          K.fx.dust(F.x + (Math.random() - 0.5), F.z + (Math.random() - 0.5));
    },
    hide() {
      for (const F of fruits) F.g.visible = false;
    },
  } satisfies Part;
}
