// Builds the static outdoor scene into the OUT batch (VEG for the water plants).
// Builder order is part of the contract: later builders rely on the batch state the
// earlier ones leave, and the seeded rnd/R calls must stay in this sequence.
function buildOutdoors() {
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.ground = 0;
  buildPlazaGround();
  buildFountain();
  buildFestivalLines();
  placeMarketStalls();
  placePlazaDecor();
  placeLampPosts();
  addRoadPaths();
  buildRiverBridge();
  buildFishersDock();
  scatterWaterPlants();
  buildPumpkinPatch();
  buildChickenPen();
  buildWheatField();
  buildGraveyard();
  placeRoadsideProps();
  B.ground = -1;
}
