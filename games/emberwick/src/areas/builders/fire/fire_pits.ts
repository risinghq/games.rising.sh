// ---- fire & light: campfire and brazier -----------------------------------------------------------
import { TAU, rnd, vary } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { box, sph } from "../../../core/geometry/primitives.js";
import { colCirc } from "../../../core/physics.js";
import { WOOD } from "../../../props/context.js";
import { kfire } from "../../../reg_b/region-types-paths.js";
import { brazier } from "../../../reg_b/region-setpieces.js";
import { EditorHandle, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop_specs.js";
import { akind } from "../../catalogue/kind.js";
import { inF, q2 } from "../../catalogue/ground.js";

const FLAME_KIND: Record<string, string> = {
  warm: "hearth",
  white: "forge",
  blue: "ghost",
  violet: "gloam",
};

const CAMPFIRE_STONE_COUNT = 9,
  CAMPFIRE_RING_RADIUS = 0.55,
  CAMPFIRE_STONE_RADIUS = [0.11, 0.16],
  CAMPFIRE_STONE_COLOR = 0x8a857c,
  CAMPFIRE_ASH_COLOR = 0x2a2420,
  CAMPFIRE_FLAME_LIFT = 0.1,
  CAMPFIRE_FLAME_SCALE = 0.9;

function campfireStones(s: number) {
  for (let i = 0; i < CAMPFIRE_STONE_COUNT; i++) {
    const a = (i / CAMPFIRE_STONE_COUNT) * TAU;
    sph(
      Math.cos(a) * CAMPFIRE_RING_RADIUS * s,
      0.05,
      Math.sin(a) * CAMPFIRE_RING_RADIUS * s,
      q2(rnd(CAMPFIRE_STONE_RADIUS[0], CAMPFIRE_STONE_RADIUS[1]) * s),
      vary(CAMPFIRE_STONE_COLOR, 0.12),
      PAT.STONE,
      { det: 0, jit: 0.25, sy: 0.7 },
    );
  }
}

function campfireLogsAndAsh(s: number) {
  box(-0.12 * s, 0, 0, 0.6 * s, 0.1 * s, 0.12 * s, WOOD.black, PAT.BARK, {
    ry: 0.45,
  });
  box(0.1 * s, 0, 0.04, 0.55 * s, 0.1 * s, 0.12 * s, WOOD.dark, PAT.BARK, {
    ry: -0.5,
  });
  box(0, -0.01, 0, 0.9 * s, 0.02, 0.9 * s, CAMPFIRE_ASH_COLOR, PAT.NOISE, {
    occ: 0,
  });
}

akind("campfire", {
  cat: "Fire & light",
  icon: "fire",
  desc: "A ring of stones and a fire your lantern can kindle or draw from.",
  named: true,
  r: 0.7,
  lift: true,
  clearGrass: 1.1,
  scale: AP.num(1, 0.5, 2.5, 0.1),
  props: {
    state: AP.en("lit", ["lit", "unlit"], { bare: true, label: "fire" }),
  },
  build(h: EditorHandle, o: EditorResolved) {
    const s = o.s;
    inF(o, () => {
      campfireStones(s);
      campfireLogsAndAsh(s);
      colCirc(0, 0, CAMPFIRE_RING_RADIUS * s, -0.2, 0.45);
    });
    kfire(h.fid, "hearth", o.x, o.y + CAMPFIRE_FLAME_LIFT * s, o.z, {
      s: CAMPFIRE_FLAME_SCALE * s,
      lit: o.P.state! === "lit",
      label: o.name || "the campfire",
      teach: false,
    });
  },
});

akind("brazier", {
  cat: "Fire & light",
  icon: "fire",
  desc: "An iron fire basket on a stone foot. Its flame can be any colour.",
  named: true,
  r: 0.4,
  lift: true,
  rot: false,
  props: {
    state: AP.en("lit", ["lit", "unlit"], { bare: true, label: "fire" }),
    flame: AP.en("warm", Object.keys(FLAME_KIND)),
  },
  build(h: EditorHandle, o: EditorResolved) {
    const f = brazier(o.x, o.z, {
      y: o.y,
      id: h.fid,
      kind: FLAME_KIND[o.P.flame!],
      lit: o.P.state! === "lit",
      label: o.name || "the brazier",
    });
    f.teach = false;
  },
});
