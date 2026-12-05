import { PI, clamp, rng } from "../kit.js";
import { createCrowd, SPECIES_KEYS } from "../folk/index.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { State } from "../../sim/types.js";
import type { WeighoffCtx, Part } from "./context.js";
import type { Fruit } from "./fruit.js";
import { SC } from "./constants.js";

const WATCHING = [
  "dawn",
  "arrive",
  "welcome",
  "lift",
  "inspect",
  "pretty",
  "weigh",
  "results",
];
const KIDS_AT_FRONT = 6;

/** The neighbours: a ring round the giant while she is lifted by hand, otherwise a loose crowd watching the scale from the path. */
export function createCrowdView({ K }: WeighoffCtx) {
  let crowd: ReturnType<typeof createCrowd> | null = null;
  let species: string[] = [],
    size = 0,
    year = 0,
    cheering = 0;

  // each year draws its own crowd, sized by the neighbours who came to the lift
  function pickCrowd(wo: State["weighoff"]) {
    year = wo.year;
    const cr = rng(9100 + wo.year);
    const liftStep = wo.steps.find(
      (x): x is Extract<WeighoffStep, { k: "lift" }> => x.k === "lift",
    );
    size = clamp(liftStep?.neighbours ?? 6, 6, 16);
    species = Array.from(
      { length: size + KIDS_AT_FRONT },
      () => SPECIES_KEYS[(cr.rand() * SPECIES_KEYS.length) | 0] ?? "possum",
    );
  }

  function sync(
    s: State,
    st: WeighoffStep,
    dt: number,
    t: number,
    mine: Fruit[],
  ) {
    if (!WATCHING.includes(st.k)) {
      if (crowd) crowd.group.visible = false;
      return;
    }
    if (!crowd) crowd = createCrowd(K, { adults: 16, kids: 10 });
    const wo = s.weighoff;
    if (year !== wo.year) pickCrowd(wo);
    crowd.group.visible = true;
    crowd.begin();
    const yours = wo.entries.filter((e) => e.you);
    const lifting = st.k === "lift" ? yours.find((e) => e.id === st.id) : null,
      F = lifting ? (mine[yours.indexOf(lifting)] ?? null) : null;
    const hopNow = cheering > 0;
    cheering = Math.max(0, cheering - dt);
    for (let i = 0; i < size; i++) {
      let x = 0,
        z = 0,
        h = 0;
      if (F && st.k === "lift" && !st.auto) {
        // around the lifting ring, moving with her
        const a = (i / size) * PI * 2 + 0.3,
          R = F.size + 0.75;
        x = F.x + Math.cos(a) * R;
        z = F.z + Math.sin(a) * R;
        h = Math.atan2(F.x - x, F.z - z);
      } else {
        const row = i % 2,
          col = Math.floor(i / 2);
        x = -19.0 + col * 0.95 + row * 0.45;
        z = 13.2 + row * 0.9 + Math.sin(i * 7.1) * 0.2;
        h = Math.atan2(SC.x - x, SC.z - z);
      }
      crowd.put(
        species[i] ?? "possum",
        false,
        x,
        z,
        h,
        t * 3 + i,
        hopNow ? 0.6 : 0,
        { hop: hopNow || (st.k === "results" && i % 3 === 0) },
      );
    }
    for (let i = 0; i < Math.min(KIDS_AT_FRONT, Math.floor(size / 2)); i++) {
      const x = -18.6 + i * 0.7,
        z = 15.1 + (i % 2) * 0.3;
      crowd.put(
        species[size + i] ?? "possum",
        true,
        x,
        z,
        Math.atan2(SC.x - x, SC.z - z),
        t * 4 + i,
        0,
        { hop: hopNow || (st.k === "weigh" && i % 2 === 0) },
      );
    }
    crowd.end();
  }

  return {
    sync,
    /** The crowd hops for this many seconds. */
    cheer(seconds: number) {
      cheering = seconds;
    },
    hide() {
      if (crowd) crowd.group.visible = false;
    },
    dispose() {
      crowd?.dispose();
    },
  } satisfies Part;
}
