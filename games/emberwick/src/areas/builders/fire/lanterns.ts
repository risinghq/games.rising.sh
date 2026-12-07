// ---- fire & light: strings of paper lanterns ------------------------------------------------------
import { PAT } from "@/core/materials/pattern-ids-uniforms.js";
import { cyl, sph } from "@/core/geometry/primitives.js";
import { addCircW } from "@/core/physics.js";
import { terrainH } from "@/core/terrain/height-cache.js";
import { addEmitter } from "@/core/emitters.js";
import { MET, WOOD } from "@/props/context.js";
import { festivalLine } from "@/props/festival.js";
import type { EditorHandle, EditorPoint, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop-specs.js";
import { akind } from "../../catalogue/kind.js";

const LANTERN_COLS: Record<string, number[]> = {
  festival: [0xff6a3a, 0xffc04a, 0x8adf6a, 0x6ab8ff, 0xd88aff],
  warm: [0xffb04a, 0xff8a3a, 0xffd07a],
  blue: [0x6ab8ff, 0x8ad0ff, 0xbfe0ff],
  green: [0x7affa0, 0xb0ff8a],
};

const LANTERN_STRING_HEIGHT = 2.75,
  LANTERN_MIN_SPAN = 0.5,
  LANTERN_MAX_SAG = 0.6,
  LANTERN_SAG_PER_METRE = 0.06,
  LANTERN_SPACING = 0.9,
  LANTERN_MIN_COUNT = 3,
  LANTERN_GLOW = 0.32,
  LANTERN_FLICKER = 0.04,
  LANTERN_MIDPOINT_LIGHT = 0xffb060;

function lanternPost(x: number, z: number) {
  const y = terrainH(x, z);
  cyl(x, y - 0.2, z, 0.06, 0.08, 3.05, 6, WOOD.dark, PAT.BARK);
  sph(x, y + 2.85, z, 0.09, MET.iron, PAT.METAL, { det: 0 });
  addCircW(x, z, 0.1, y - 0.5, y + 3);
}

// Hangs a string of lanterns between two posts, with one real light at the middle of the string.
function lanternString(
  [x0, z0]: EditorPoint,
  [x1, z1]: EditorPoint,
  palette: number[],
) {
  const span = Math.hypot(x1 - x0, z1 - z0);
  if (span < LANTERN_MIN_SPAN) return;
  const lanterns = festivalLine(
    [x0, terrainH(x0, z0) + LANTERN_STRING_HEIGHT, z0],
    [x1, terrainH(x1, z1) + LANTERN_STRING_HEIGHT, z1],
    Math.min(LANTERN_MAX_SAG, span * LANTERN_SAG_PER_METRE),
    Math.max(LANTERN_MIN_COUNT, Math.round(span / LANTERN_SPACING)),
    palette,
  );
  for (const l of lanterns)
    addEmitter(l.p.x, l.p.y, l.p.z, {
      color: l.c,
      int: 0,
      glow: LANTERN_GLOW,
      night: 1,
      flick: LANTERN_FLICKER,
    });
  const middle = lanterns[Math.floor(lanterns.length / 2)];
  if (middle)
    addEmitter(middle.p.x, middle.p.y - 0.3, middle.p.z, {
      color: LANTERN_MIDPOINT_LIGHT,
      int: 2.4,
      range: 6,
      glow: 0,
      night: 1,
      flick: 0.05,
    });
}

akind("lanterns", {
  cat: "Fire & light",
  icon: "lanterns",
  desc: "Strings of paper lanterns between posts — click post by post.",
  multi: true,
  r: 0.4,
  rot: false,
  props: {
    colors: AP.en("festival", Object.keys(LANTERN_COLS), { label: "colours" }),
  },
  build(_h: EditorHandle, o: EditorResolved) {
    const pts = o.pts!,
      palette = LANTERN_COLS[o.P.colors!];
    for (const [x, z] of pts) lanternPost(x, z);
    if (!palette) return;
    for (let i = 0; i < pts.length - 1; i++)
      lanternString(pts[i]!, pts[i + 1]!, palette);
  },
});
