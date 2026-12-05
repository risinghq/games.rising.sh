// ---- Southfields: the road south, the Long Field and the farms ----------------------------------------
import { B } from "../../core/geometry/builder.js";
import {
  buildCrossroads,
  buildRoadGate,
  startSouthfieldsBatch,
} from "./road.js";
import { buildHedgerows } from "./hedgerows.js";
import { buildLongField } from "./long_field.js";
import { buildEastBank, buildFarmyard } from "./farmyard.js";
import { buildEastBridge } from "./east_bridge.js";
import { scatterCountry } from "./scattered_country.js";

export function buildSouthfields() {
  startSouthfieldsBatch(1);
  B.ground = 0;
  buildRoadGate();
  buildCrossroads();
  buildHedgerows();
  buildLongField();
  buildFarmyard();
  buildEastBank();
  buildEastBridge();
  scatterCountry();
  B.ground = -1;
}
