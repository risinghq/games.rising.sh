import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import type { GeomWallSide } from "../../core/geometry/building-state.js";
import { planeHere } from "../../core/geometry/building-state.js";
import { buildWall } from "../walls/wall.js";
import type { RectPlan } from "./model.js";
import { WALL_SIDES, rectStyle } from "./model.js";

const TIMBER_POST = { inset: 0.08, width: 0.18, depth: 0.07, outset: 0.03 };
const WALL_GHOST_FADE = 0.12;

export function addRectWalls(plan: RectPlan) {
  const { spec, building, levels, levelCount } = plan;
  for (let floor = 0; floor < levelCount; floor++) {
    const bottom = floor === 0 ? 0 : levels[floor]!;
    const top = floor + 1 < levelCount ? levels[floor + 1]! : spec.wallTop;
    building.walls[floor] = {};
    for (const side of WALL_SIDES) {
      if (spec.skipWall && spec.skipWall.includes(side + floor)) continue;
      addRectWall(plan, side, floor, bottom, top);
    }
  }
}

function addRectWall(
  plan: RectPlan,
  side: GeomWallSide,
  floor: number,
  bottom: number,
  top: number,
) {
  const { spec, building, levels, wallThickness: t } = plan;
  const sd = plan.sides[side];
  building.frame();
  B.push(sd.pos[0], 0, sd.pos[1], sd.ry);
  const group = building.group(`w${floor}${side}`, {
    kind: "wall",
    floor,
    plane: planeHere(sd.len / 2),
    side,
    ghost: WALL_GHOST_FADE,
  });
  building.walls[floor]![side] = group;
  const openings = ((spec.open && spec.open[side]) || [])
    .filter((e) => e[0] === floor)
    .map((e) => ({
      ...e[1],
      x: sd.conv(e[1].x),
      b: levels[floor]! + (e[1].b ?? 0) - bottom,
    }));
  const style = rectStyle(plan, floor);
  buildWall(sd.len, bottom, top, t, openings, style, group, {
    ground: floor === 0,
    floorY: levels[floor]! - bottom,
  });
  if (style.timber && (side === "S" || side === "N")) {
    const postBottom = floor === 0 && style.plinth ? style.plinth.h : bottom;
    for (const e of [-1, 1]) {
      box(
        e * (plan.width / 2 - TIMBER_POST.inset),
        postBottom,
        t / 2 + TIMBER_POST.outset,
        TIMBER_POST.width,
        top - postBottom,
        TIMBER_POST.depth,
        style.timber,
        PAT.PLANK,
      );
    }
  }
  if (spec.onWall) spec.onWall(building, side, floor, group);
  B.pop();
}
