import { makeTownsfolk } from "../folk/index.js";
import type { Folk } from "../folk/index.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { WeighoffCtx, Part } from "./context.js";
import { JUDGES, MAYOR, YAW } from "./constants.js";

const MAYOR_ON = ["arrive", "welcome", "lift", "pretty", "weigh", "results"];

/** The Mayor, who emcees from beside the scale, and the judges, who hold up their cards for the Prettiest. */
export function createOfficials({ root }: WeighoffCtx) {
  const folks = new Map<string, Folk>();
  const townie = (key: string) => {
    const had = folks.get(key);
    if (had) return had;
    const f = makeTownsfolk(key);
    root.add(f.root);
    folks.set(key, f);
    return f;
  };

  function sync(st: WeighoffStep, dt: number, stepT: number, liftHop: number) {
    const k = st.k;
    const mayor = townie("mayor");
    mayor.root.visible = MAYOR_ON.includes(k);
    mayor.root.position.set(MAYOR.x, 0, MAYOR.z);
    mayor.root.rotation.y = YAW - 0.3;
    mayor.animate(
      dt,
      0,
      k === "welcome" || k === "results"
        ? { wave: stepT < 2.5 }
        : k === "lift"
          ? { cheer: liftHop > 0.2 }
          : {},
    );
    const judges = st.k === "pretty" ? st.judges : [];
    for (const [key, f] of folks)
      if (key !== "mayor" && !judges.includes(key)) f.root.visible = false;
    judges.forEach((j, i) => {
      const spot = JUDGES[i];
      if (!spot) return;
      const f = townie(j);
      f.root.visible = true;
      f.root.position.set(spot.x, 0, spot.z);
      f.root.rotation.y = YAW;
      f.animate(dt, 0, { cheer: stepT > 1 + i * 0.7 && stepT < 2.2 + i * 0.7 });
    });
  }

  return {
    sync,
    hide() {
      for (const f of folks.values()) f.root.visible = false;
    },
    dispose() {
      for (const f of folks.values()) f.dispose();
    },
  } satisfies Part;
}
