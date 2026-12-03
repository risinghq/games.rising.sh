// ---- the Barrow Downs --------------------------------------------------------------------------------------------
function buildDowns() {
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
