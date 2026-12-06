// ---- the Barrow Downs --------------------------------------------------------------------------------------------
import { B } from "../../core/geometry/builder.js";
import { SITES } from "../region-types-paths.js";
import { wayfirePillar } from "../region-setpieces.js";
import { buildKindlingCircle } from "./kindling-circle.js";
import { buildFoundersBarrow } from "./founders-barrow.js";
import { buildLesserBarrows } from "./lesser-barrows.js";
import { buildOrrinCamp } from "./orrin-camp.js";
import { scatterDownsFlora } from "./downs-flora.js";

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
