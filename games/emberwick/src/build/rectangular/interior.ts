import { B } from "../../core/geometry/builder.js";
import { WOOD } from "../../props/context.js";
import type { GeomOpenType } from "../../core/geometry/building-state.js";
import { planeHere } from "../../core/geometry/building-state.js";
import { buildWall } from "../walls/wall.js";
import { railing, stairs } from "../stairs-fixtures.js";
import type { RectPlan } from "./model.js";
import { rectStyle } from "./model.js";
import { UPPER_SLAB_THICKNESS } from "./floors.js";

const PARTITION_THICKNESS = 0.16;
const PARTITION_BOTTOM_SINK = 0.02;
const PARTITION_CEILING_GAP = UPPER_SLAB_THICKNESS;
const PARTITION_GHOST_FADE = 0.2;
const PARTITION_DOOR: { type: GeomOpenType; h: number; b: number; w: number } =
  {
    type: "door",
    h: 2.15,
    b: 0.02,
    w: 1.0,
  };

export function addRectStairs(plan: RectPlan) {
  const { spec, building, levels } = plan;
  for (const st of spec.stairs || []) {
    building.frame();
    B.to(building.furnGroup(st.from).batch);
    B.occ = 0;
    stairs(
      st.x,
      st.z,
      st.ry,
      st.w,
      st.len,
      levels[st.from]!,
      levels[st.from + 1]!,
      {
        open: st.open ?? "R",
        c: st.c,
      },
    );
    B.occ = 1;
    if (st.rails) {
      B.to(building.furnGroup(st.from + 1).batch);
      B.occ = 0;
      for (const r of st.rails)
        railing(r[0], r[1], r[2], r[3], levels[st.from + 1]!);
      B.occ = 1;
    }
  }
}

export function addRectPartitions(plan: RectPlan) {
  const { spec, building, levels, levelCount } = plan;
  for (const part of spec.parts || []) {
    const [x0, z0] = part.a;
    const [x1, z1] = part.b;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const angle = Math.atan2(-(z1 - z0), x1 - x0);
    building.frame();
    B.push((x0 + x1) / 2, 0, (z0 + z1) / 2, angle);
    const group = building.group(`p${part.f}_${x0}_${z0}`, {
      kind: "iwall",
      floor: part.f,
      plane: planeHere(len / 2),
      ghost: PARTITION_GHOST_FADE,
    });
    const bottom = levels[part.f]! - PARTITION_BOTTOM_SINK;
    const top =
      part.f + 1 < levelCount
        ? levels[part.f + 1]! - PARTITION_CEILING_GAP
        : spec.wallTop;
    const style = rectStyle(plan, part.f);
    const openings = (part.ops || []).map((o) => ({
      ...PARTITION_DOOR,
      ...o,
      x: o.d - len / 2,
    }));
    buildWall(
      len,
      bottom,
      top,
      PARTITION_THICKNESS,
      openings,
      {
        ext: style.ext,
        int: part.c ?? style.int,
        intPat: part.pat ?? style.intPat,
        trim: WOOD.dark,
      },
      group,
      { interior: true },
    );
    B.pop();
  }
}
