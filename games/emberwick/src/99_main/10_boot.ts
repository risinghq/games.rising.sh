let READY: boolean = false;

const BOOT_T0: number = performance.now();
const btime = (label: string): void =>
  console.debug(`[boot] ${label} ${((performance.now() - BOOT_T0) / 1000).toFixed(2)}s`);

const GRASS_DENSITY = IS_TOUCH ? 0.55 : 1;
const VEG_ROUGHNESS = 0.92;
const ORB_LIGHT = { color: 0xa8dcff, int: 1.5, range: 6, flick: 0.05, glow: 0.5, prio: 4 };
const BOOT_PARTY_SPOT = { x: -3.6, z: -14.4, facing: 0 };

// Shows a title on the loading screen and lets the browser paint it before the next heavy step.
async function bootStage(status: string): Promise<void> {
  UI.status(status);
  await nextFrame();
}

function mountRenderer(): void {
  $("stage").appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.setPixelRatio(Math.min(MAX_DPR, BOOT_PIXEL_RATIO_CAP));
  resize();
  addEventListener("resize", resize);
}

// Hands everything built so far to the GPU as merged meshes.
function mergeGeometry(): void {
  for (const g of fadeGroups) {
    g.build(scene);
    for (const m of g.extra) scene.add(m);
  }
  OUT.build(scene, worldMat());
  VEG.build(scene, worldMat({ rough: VEG_ROUGHNESS }));
  collectSurface();
}

function createOrbLight(): void {
  B.reset();
  ORB.e = addEmitter(0, 0, 0, ORB_LIGHT);
  ORB.e.dynamic = true;
}

function bootCustomAreas(): void {
  try {
    EmberwickAreas.API.areas.boot();
  } catch (e) {
    console.error("custom areas", e);
  }
}

async function compileShaders(): Promise<void> {
  try {
    await renderer.compileAsync(scene, camera);
  } catch (e) {
    renderer.compile(scene, camera);
  }
}

async function boot(): Promise<void> {
  mountRenderer();
  applyTime(0);
  UI.init();
  await bootStage("laying foundations · raising walls");
  buildVillage();
  btime("buildVillage");
  defineVegKinds();
  buildRegionStructures();
  btime("buildRegionStructures");
  await bootStage("levelling the land");
  bakeTerrain();
  btime("bakeTerrain");
  await bootStage("cobbling the square · stringing lanterns");
  buildOutdoors();
  btime("buildOutdoors");
  await bootStage("ploughing the Southfields");
  buildSouthfields();
  buildNorthWatch();
  buildBeacons();
  btime("buildSouthfields");
  await bootStage("flooding the fen");
  buildFen();
  btime("buildFen");
  await bootStage("raising the barrows");
  buildDowns();
  btime("buildDowns");
  await bootStage("growing the Gloamwood");
  buildGloamwood();
  btime("buildGloamwood");
  await bootStage("planting the orchard");
  scatterVegetation();
  btime("scatterVegetation");
  await bootStage("raising the mountain");
  buildMountain();
  buildCaveMouth();
  buildIVeg();
  btime("buildMountain");
  await bootStage("shaping hills and the river");
  buildTerrain();
  buildWater();
  btime("buildTerrain");
  buildGrass(GRASS_DENSITY);
  btime("buildGrass");
  await bootStage("merging geometry");
  mergeGeometry();
  btime("collectSurface");
  await bootStage("digging the tunnels");
  buildUnderground();
  btime("buildUnderground");
  await bootStage("waking the villagers");
  spawnPeople();
  spawnAnimals();
  spawnUnderground();
  spawnUgAnimals();
  btime("spawnPeople");
  createOrbLight();
  await bootStage("waking the story");
  initFires();
  initMagic();
  setupStory();
  initMagicWorld();
  btime("story");
  initParticles();
  initGlows();
  await bootStage("building your own places");
  bootCustomAreas();
  btime("areas");
  teleportParty(BOOT_PARTY_SPOT.x, BOOT_PARTY_SPOT.z, BOOT_PARTY_SPOT.facing);
  btime("initFx");
  bindInput(renderer.domElement);
  UI.buildPortraits();
  btime("UI.buildPortraits");
  UI.buildMap();
  btime("UI.buildMap");
  await bootStage("compiling shaders");
  await compileShaders();
  READY = true;
  UI.ready();
}
