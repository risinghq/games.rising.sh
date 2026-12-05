// ---- fire & light: the wayfire --------------------------------------------------------------------
import { PI } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../../core/geometry/builder.js";
import { box, cyl, lathe } from "../../../core/geometry/primitives.js";
import { addCircW } from "../../../core/physics.js";
import { kfire } from "../../../reg_b/region-types-paths.js";
import { MAPDOTS } from "../../../ui/shared.js";
import { EditorHandle, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop_specs.js";
import { akind } from "../../catalogue/kind.js";

const WAYFIRE_PILLAR_COUNT = 4,
  WAYFIRE_PILLAR_RADIUS = 0.33,
  WAYFIRE_STONE = 0x8a857c,
  WAYFIRE_PILLAR_STONE = 0x9a948a,
  WAYFIRE_DARK_STONE = 0x6a665e,
  WAYFIRE_GLOW_PANEL = 0xd8b060,
  WAYFIRE_COLLIDER_RADIUS = 0.5,
  WAYFIRE_MAP_DOT_RADIUS = 1.6,
  WAYFIRE_MAP_DOT_COLOR = "#ffcf7a",
  WAYFIRE_FLAME_HEIGHT = 1.95,
  WAYFIRE_FLAME_SCALE = 0.8;

const WAYFIRE_BOWL_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.3, 0.02],
  [0.46, 0.22],
  [0.42, 0.26],
  [0.001, 0.12],
];

// A stone plinth and shaft, four posts round the top, a bowl, and a glowing panel on the front.
function wayfireStonework() {
  cyl(0, -0.3, 0, 0.62, 0.72, 0.5, 8, WAYFIRE_STONE, PAT.STONE);
  cyl(0, 0.2, 0, 0.3, 0.38, 1.5, 8, WAYFIRE_PILLAR_STONE, PAT.STONE);
  for (let i = 0; i < WAYFIRE_PILLAR_COUNT; i++) {
    const a = (i * PI) / 2;
    box(
      Math.cos(a) * WAYFIRE_PILLAR_RADIUS,
      0.7,
      Math.sin(a) * WAYFIRE_PILLAR_RADIUS,
      0.06,
      0.6,
      0.06,
      WAYFIRE_DARK_STONE,
      PAT.STONE,
      { ry: a },
    );
  }
  lathe(0, 1.7, 0, WAYFIRE_BOWL_PROFILE, 10, WAYFIRE_DARK_STONE, PAT.STONE);
  box(0, 0.9, 0.36, 0.3, 0.3, 0.04, WAYFIRE_GLOW_PANEL, 0, {
    em: -1.2,
    occ: 0,
  });
}

akind("wayfire", {
  cat: "Fire & light",
  icon: "wayfire",
  desc: "A stone wayfire. Kindle it and you can travel here from the map — and the gloam keep away.",
  named: true,
  r: 0.8,
  clearGrass: 1.4,
  props: {
    state: AP.en("unlit", ["lit", "unlit"], { bare: true, label: "fire" }),
  },
  build(h: EditorHandle, o: EditorResolved) {
    const y = o.y;
    B.push(o.x, y, o.z, o.ry);
    wayfireStonework();
    B.pop();
    addCircW(o.x, o.z, WAYFIRE_COLLIDER_RADIUS, y - 0.5, y + 2);
    MAPDOTS.push({
      x: o.x,
      z: o.z,
      r: WAYFIRE_MAP_DOT_RADIUS,
      c: WAYFIRE_MAP_DOT_COLOR,
    });
    kfire(h.fid, "wayfire", o.x, y + WAYFIRE_FLAME_HEIGHT, o.z, {
      s: WAYFIRE_FLAME_SCALE,
      label: o.name || h.area.hdr!.name,
      wayfire: true,
      lit: o.P.state! === "lit",
    });
  },
});
