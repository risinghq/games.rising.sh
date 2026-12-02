// ---- Southfields: the road south, the Long Field and the farms ----------------------------------------

function buildSouthfields() {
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
