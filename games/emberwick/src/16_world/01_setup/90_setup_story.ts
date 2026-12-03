// ---- setup: runs once at boot, after everything is built and everyone is spawned --------------------------------------------------
// The order matters: characters are remembered before the hats and meshes that refer to them.
function setupStory(): void {
  storyMat.surf = worldMat({ rough: 0.8 });
  storyMat.free = worldMat({ rough: 0.8, layer: 0 });
  for (const c of CHARS) remember(c);
  placeOrrinInCocoon();
  spawnMotherHesk();
  spawnAdaEcho();
  placeWorldHats();
  placeTrollHat();
  buildBarrowSlab();
  buildOrrinCocoon();
  buildHart();
  for (const s of WISPSPOTS) addWisp(s.x, s.z);
  placeIsleCat();
  placeIsleToad();
  // the weaver's own cat is out on the fen, not by the fire
  STORY.homeCat = ANIMALS.find((a) => a.kind === "cat" && a.b === V.weaver);
  setupSpots();
  setupZones();
  lockFires();
  lightSquareWayfire();
  addStoryReveals();
}
