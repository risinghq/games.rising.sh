// ---- danger ---------------------------------------------------------------------------------------------------------------
import { NIGHT } from "../../systems/lighting/light_pool.js";
import { G } from "../../state.js";
import { COMBAT } from "../../combat/enemy-core/state_stats.js";
import type { EditorHandle, EditorProps, EditorResolved } from "../types.js";
import { AP } from "../catalogue/prop_specs.js";
import { akind } from "../catalogue/kind.js";
import { EDITOR } from "../../editor/api.js";

akind("gloam", {
  cat: "Danger",
  icon: "gloam",
  label: "Gloam haunt",
  desc: "The gloam gather here — at night, or always. Lit wayfires keep them off.",
  r: 3,
  rot: false,
  props: {
    radius: AP.num(18, 4, 60, 1),
    max: AP.int(3, 1, 8, { label: "at most" }),
    when: AP.en("night", ["night", "always"]),
    foes: AP.en("gloamling", ["gloamling", "shade", "mixed"]),
  },
  pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) {
    const P = o.P;
    COMBAT.zones.push({
      id: h.fid,
      x: o.x,
      z: o.z,
      r: P.radius!,
      max: P.max!,
      types:
        P.foes! === "mixed" ? ["gloamling", "gloamling", "shade"] : [P.foes!],
      when: () =>
        !!G.started &&
        !EDITOR.active &&
        !G.ending &&
        (P.when! === "always" || NIGHT > 0.55),
    });
  },
});
