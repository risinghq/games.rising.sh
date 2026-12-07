import { mountAccountChip } from "@rising/account";
import { joinAccount } from "./account.js";
import { IS_TOUCH } from "../core/shared.js";
import { worldMat } from "../core/materials/world-material.js";
import { B } from "../core/geometry/builder.js";
import { bakeTerrain } from "../core/terrain/height-cache.js";
import { fadeGroups } from "../core/fade-groups.js";
import { addEmitter } from "../core/emitters.js";
import {
  VEG,
  camera,
  createRenderer,
  renderer,
  scene,
} from "../registry/scene.js";
import { paintBlobShadow } from "../chars/models/blob-shadow.js";
import { OUT } from "../core/geometry/batches.js";
import { buildTerrain } from "../world/terrain.js";
import { buildWater } from "../world/water.js";
import { buildGrass } from "../world/grass-lifecycle.js";
import { buildMountain } from "../world/mountain.js";
import { buildIVeg } from "../vegetation/instancing.js";
import { defineVegKinds } from "../vegetation/ground-cover-kinds.js";
import { buildRegionStructures } from "../regions/region-structures.js";
import { buildSouthfields } from "../regions/southfields/build.js";
import { buildNorthWatch } from "../regions/north-watch.js";
import { buildBeacons } from "../regions/beacons.js";
import { buildFen } from "../regions/wisp-fen.js";
import { buildDowns } from "../regions/barrow-downs/downs.js";
import { buildGloamwood } from "../regions/gloamwood.js";
import { buildUnderground } from "../under/layout/build.js";
import { buildCaveMouth } from "../under/cave-mouth.js";
import { buildVillage } from "../village/assembly.js";
import { buildOutdoors } from "../village/outdoors/build.js";
import { scatterVegetation } from "../village/vegetation-scatter.js";
import { spawnPeople } from "../chars/population/outdoor-folk.js";
import { spawnAnimals } from "../chars/population/animals.js";
import { spawnUgAnimals, spawnUnderground } from "../chars/underground.js";
import { initParticles } from "../systems/particles.js";
import { initGlows } from "../systems/lighting/glows.js";
import { ORB } from "../systems/lighting/light-pool.js";
import { applyTime } from "../systems/lighting/day-night.js";
import { collectSurface } from "../systems/underground.js";
import { bindInput } from "../systems/input/bind.js";
import { teleportParty } from "../systems/companions.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import { assembleUI } from "../ui/assemble.js";
import { assembleEditor } from "../editor/assemble.js";
import { initFires } from "../magic/fire/index.js";
import { initMagic } from "../magic/lantern.js";
import { initMagicWorld } from "../magic/magic-world.js";
import { setupStory } from "../setup/setup-story.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import {
  BOOT_PIXEL_RATIO_CAP,
  MAX_DPR,
  nextFrame,
  resize,
} from "./renderer.js";
import { markReady } from "./ready.js";

// Boot phases show on the devtools Performance timeline as user-timing marks.
const btime = (label: string): void => {
  performance.mark(`boot:${label}`);
};

const GRASS_DENSITY = IS_TOUCH ? 0.55 : 1;
const VEG_ROUGHNESS = 0.92;
const ORB_LIGHT = {
  color: 0xa8dcff,
  int: 1.5,
  range: 6,
  flick: 0.05,
  glow: 0.5,
  prio: 4,
};
const BOOT_PARTY_SPOT = { x: -3.6, z: -14.4, facing: 0 };

// Shows a title on the loading screen and lets the browser paint it before the next heavy step.
async function bootStage(status: string): Promise<void> {
  UI.status(status);
  await nextFrame();
}

function mountRenderer(): void {
  createRenderer();
  paintBlobShadow();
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
    AREAS.boot();
  } catch (e) {
    console.error("custom areas", e);
  }
}

async function compileShaders(): Promise<void> {
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    renderer.compile(scene, camera);
  }
}

export async function boot(): Promise<void> {
  mountRenderer();
  applyTime(0);
  assembleUI();
  assembleEditor();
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
  mountAccountChip();
  await joinAccount();
  markReady();
  UI.ready();
}
