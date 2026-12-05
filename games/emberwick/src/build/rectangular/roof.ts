import { PI } from "../../core/shared.js";
import { B } from "../../core/geometry/builder.js";
import type { Building, GeomRoof } from "../../core/geometry/building_state.js";
import { chimney } from "../stairs_fixtures.js";
import { gableRoof, hipRoof } from "../roofs.js";
import type { RectPlan } from "./model.js";
import { OUT } from "../../core/geometry/batches.js";

const THATCH_THICKNESS = 0.42;
const TILE_ROOF_THICKNESS = 0.16;
const CHIMNEY_SINK_BELOW_WALL_TOP = 0.5;

export function addRectRoof(plan: RectPlan) {
  const { spec, building } = plan;
  building.frame();
  B.to(building.roof.batch);
  const roof = spec.roof;
  if (roof.type === "gable" || roof.type === "thatch") addGableRoof(plan, roof);
  else if (roof.type === "hip") {
    hipRoof(
      plan.width,
      plan.depth,
      spec.wallTop,
      roof.pitch,
      roof.oh,
      roof.c,
      roof.pat,
    );
  }
  for (const ch of spec.chimneys || []) {
    building.frame();
    B.to(building.roof.batch);
    chimney(
      ch.x,
      ch.z,
      ch.from ?? spec.wallTop - CHIMNEY_SINK_BELOW_WALL_TOP,
      ch.top,
      ch.w,
      ch.d,
      ch.c,
      ch.pat,
    );
  }
  if (spec.roofExtra) {
    building.frame();
    B.to(building.roof.batch);
    spec.roofExtra(building);
  }
}

// A roof whose ridge runs along z is built along x and turned a quarter.
function addGableRoof(plan: RectPlan, roof: GeomRoof) {
  const { spec, width, depth } = plan;
  const alongZ = roof.axis === "z";
  if (alongZ) B.push(0, 0, 0, PI / 2);
  gableRoof(
    alongZ ? depth : width,
    alongZ ? width : depth,
    spec.wallTop,
    roof.pitch,
    roof.oh,
    roof.c,
    roof.pat,
    {
      thick: roof.type === "thatch" ? THATCH_THICKNESS : TILE_ROOF_THICKNESS,
      gableColor: roof.gableColor ?? spec.style.ext,
      gablePat: roof.gablePat ?? spec.style.extPat,
      timber: roof.timber,
      gableWindow: roof.gableWindow,
      fascia: roof.fascia,
    },
  );
  if (alongZ) B.pop();
}

export function addRectFurniture(plan: RectPlan) {
  const { spec, building, levelCount } = plan;
  if (spec.furnish) {
    for (let floor = 0; floor < levelCount; floor++) {
      building.furnish(floor, (bb: Building, ff: number) =>
        spec.furnish?.(bb, ff),
      );
    }
  }
  if (spec.exterior) {
    building.frame();
    B.to(OUT);
    B.ground = 0;
    spec.exterior(building);
    B.ground = -1;
  }
}
