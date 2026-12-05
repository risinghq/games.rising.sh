// The season view's tap targets: families with a want, strays, Pamela, the runaway pumpkin and the lost joey.
import type { Zone } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import type { FamDisp } from "./families.js";
import type { GoatView } from "./goat.js";

export function createHits(
  K: Kit,
  disp: Map<number, FamDisp>,
  { G, runaway }: GoatView,
) {
  const ids = new Set<string>();
  const remove = (k: string) => {
    const i = k.indexOf(":"),
      kind = k.slice(0, i),
      id = k.slice(i + 1);
    K.hit.remove(kind === "family" ? +id : id, kind);
  };

  function clear() {
    for (const k of ids) remove(k);
    ids.clear();
  }

  return {
    clear,
    sync(s: State) {
      const live = new Set<string>(),
        se = s.season;
      const add = (box: Zone, pr = 3) => {
        K.hit.add(box, pr);
        live.add(`${box.kind}:${box.id}`);
      };
      if (s.unlocks.wants || s.clock.year > 1)
        for (const f of se.families) {
          if (f.state !== "want" || f.bubble?.kind !== "want") continue;
          const d = disp.get(f.id);
          if (d)
            add({
              kind: "family",
              id: f.id,
              circle: [d.x, d.z, 0.7],
              y: [0, 2],
            });
        }
      for (const w of se.wagons.strays)
        add({ kind: "wagon", id: w.id, circle: [w.x, w.z, 0.6], y: [0, 0.8] });
      if (se.goat && G.on)
        add(
          { kind: "goat", id: "goat", circle: [G.x, G.z, 0.7], y: [0, 1.2] },
          4,
        );
      if (se.runaway)
        add(
          {
            kind: "runaway",
            id: "runaway",
            circle: [runaway.position.x, runaway.position.z, 0.8],
            y: [0, 0.8],
          },
          4,
        );
      const j = s.events.active.find((a) => a.id === "lost_joey");
      if (j && j.x != null && j.z != null)
        add(
          { kind: "joey", id: "joey", circle: [j.x, j.z, 0.9], y: [0, 1.2] },
          4,
        );
      for (const k of ids) if (!live.has(k)) remove(k);
      ids.clear();
      for (const k of live) ids.add(k);
    },
  };
}
