// ---- the Barrow Downs --------------------------------------------------------------------------------------------
import { B } from "../../core/geometry/builder.js";
import { SITES } from "../../reg_b/region-types-paths.js";
import { wayfirePillar } from "../../reg_b/region-setpieces.js";
import { buildKindlingCircle } from "./kindling_circle.js";
import { buildFoundersBarrow } from "./founders_barrow.js";
import { buildLesserBarrows } from "./lesser_barrows.js";
import { buildOrrinCamp } from "./orrin_camp.js";
import { scatterDownsFlora } from "./downs_flora.js";

export function buildDowns() {
  B.ground = 0;
  buildKindlingCircle();
  buildFoundersBarrow();
  buildLesserBarrows();
  buildOrrinCamp();
  scatterDownsFlora();
  wayfirePillar("wf_downs", -86.5, -13, "The Downs road");
  SITES.downsSheep = [-128, -20, -100, 4];
  B.ground = -1;
}
