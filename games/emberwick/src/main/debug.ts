// A small debug surface, used by the engine panel, the tests and the console.
import * as THREE from "three";
import { V3 } from "../core/shared.js";
import { SU } from "../core/materials/pattern_ids_uniforms.js";
import { PHYS, WATER_Y, pip } from "../core/physics.js";
import { MOUTH, PADS, REG, WORLD } from "../core/terrain/layout.js";
import { HC, terrainH } from "../core/terrain/height_cache.js";
import { inCarve } from "../core/terrain/carves.js";
import { groundAt } from "../core/terrain/ground.js";
import { fadeGroups } from "../core/fade_groups.js";
import { emitters } from "../core/emitters.js";
import { ANIMS, FIRES, SMOKES } from "../props/context.js";
import { BUILDINGS, DOORS } from "../core/geometry/building_state.js";
import { PATHS, camera, renderer, scene } from "../world/scene.js";
import { pool } from "../world/sky.js";
import { terrainRefresh } from "../world/terrain.js";
import { BASEVEG } from "../world/vegetation_state.js";
import { refreshGrass } from "../world/grass_lifecycle.js";
import { GRASS } from "../world/grass_state.js";
import { IVEG } from "../reg_a/vegetation-types.js";
import {
  LAMPS,
  SITES,
  STONESETS,
  THORNS,
} from "../reg_b/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { UG, UGM, UGP, UGR } from "../under/state.js";
import { ugRegionAt } from "../under/regions/lookup.js";
import { V } from "../village/state.js";
import { ANIMALS, CHARS } from "../chars/models/parts.js";
import { PARTY, player } from "../chars/population/placement.js";
import { TIME } from "../systems/lighting/time_keys.js";
import { applyTime } from "../systems/lighting/day_night.js";
import { CUT } from "../systems/cutaway.js";
import { ugZoneAt } from "../systems/underground.js";
import { CAM } from "../systems/camera.js";
import { INPUT, KEYS } from "../systems/input/state.js";
import { teleportParty } from "../systems/companions.js";
import { INTERACT, SPOTS } from "../systems/interaction_state.js";
import { interact } from "../systems/interaction.js";
import { fixPartyY } from "../ui/support.js";
import { UI } from "../ui/compose.js";
import {
  CLOCK,
  G,
  flag,
  giveSpark,
  learn,
  q,
  qSet,
  setFlag,
} from "../state.js";
import { DLG, dlgAdvance, pickChoice } from "../dialog/dialogue.js";
import { startTalk } from "../dialog/conversation.js";
import { SCENE } from "../dialog/scene.js";
import { BREAKABLES, MAGIC, REVEALS } from "../magic/magic-types-config.js";
import { fireById, setFireLit } from "../magic/fires.js";
import { drawFlame, kindleFire } from "../magic/kindling.js";
import { cast, castWisp } from "../magic/spells.js";
import { raiseStones } from "../magic/magic-world.js";
import { COMBAT } from "../combat/enemy-core/state_stats.js";
import { killEnemy, spawnEnemy } from "../combat/enemy-core/enemy_lifecycle.js";
import { hurtEnemy } from "../combat/enemy-core/enemy_damage.js";
import { spawnBoss } from "../combat/boss-fight.js";
import { AUDIO } from "../audio/audio.js";
import { N } from "../story/types-and-helpers.js";
import { QUESTS } from "../story/quests/book.js";
import { HATS } from "../story/quests/items.js";
import { giveHat } from "../world/collectibles.js";
import { TALK } from "../story/conversation-registry.js";
import { STORY, WISPS } from "../world/shared-types-helpers.js";
import { FIELD, applyNPCState, placeFieldCrowd } from "../world/npc-state.js";
import { STATE } from "../scenes/shared.js";
import { fastTravel, startGame } from "../scenes/lifecycle.js";
import { DARK, FINALE } from "../finale/midnight-field/state.js";
import { askField } from "../finale/midnight-field/ask_field.js";
import { sceneField } from "../finale/midnight-field/scene_field.js";
import { endGame } from "../finale/endings.js";
import { AK } from "../areas/catalogue/kinds.js";
import { aparse } from "../areas/text/read/parse.js";
import { aserialize } from "../areas/text/write.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { AREA_EXAMPLE, areaTemplate } from "../areas/runtime/area-templates.js";
import { EDITOR } from "../editor/api.js";
import { EditorRunOptions, EditorRunResult } from "./renderer.js";
import { step } from "./loop.js";

const DEBUG_STEP_SECONDS = 1 / 30;
const DEBUG_STEPS_PER_SECOND = 30;
const DEBUG_MICROTASK_TURNS = 4;
const DEBUG_MACROTASK_EVERY = 45;

function debugStep(): void {
  const t = (SU.uTime.value += DEBUG_STEP_SECONDS);
  applyTime(DEBUG_STEP_SECONDS);
  step(DEBUG_STEP_SECONDS, t);
}

const round1 = (n: number): number => +n.toFixed(1);
const round2 = (n: number): number => +n.toFixed(2);

function playerSnapshot() {
  return {
    x: round2(player.x),
    y: round2(player.y),
    z: round2(player.z),
    b: CUT.b && CUT.b.id,
    ug: UG.zone,
    m: q("main"),
    scene: SCENE.name,
    dlg: DLG.active,
  };
}

// Steps the game synchronously until `sec` seconds pass or `until` returns true.
function debugSim(sec: number, until?: () => boolean) {
  for (let i = 0; i < sec * DEBUG_STEPS_PER_SECOND; i++) {
    debugStep();
    if (until && until()) break;
  }
  return { ...playerSnapshot(), f: CUT.f };
}

// Async run for the tests: steps the game, letting scenes and conversations move on between frames.
async function debugRun(
  sec: number,
  o: EditorRunOptions = {},
): Promise<EditorRunResult> {
  window.__hold = true;
  DLG.auto = !!o.auto;
  if (o.choices) DLG.autoQ = o.choices.slice();
  let i = 0;
  try {
    for (; i < sec * DEBUG_STEPS_PER_SECOND; i++) {
      debugStep();
      for (let k = 0; k < DEBUG_MICROTASK_TURNS; k++) await null;
      if (i % DEBUG_MACROTASK_EVERY === DEBUG_MACROTASK_EVERY - 1)
        await new Promise((r) => setTimeout(r, 0));
      if (o.until && o.until()) break;
    }
  } finally {
    window.__hold = false;
    DLG.auto = false;
  }
  const { x, y, z, b, ug, m, scene, dlg } = playerSnapshot();
  return {
    t: round1(i / DEBUG_STEPS_PER_SECOND),
    x,
    y,
    z,
    b,
    ug,
    m,
    scene,
    dlg,
    flame: round1(G.flame),
    warm: round1(player.warmth ?? 10),
    log: DLG.log.slice(-3),
  };
}

window.__ew = {
  THREE,
  pool,
  GRASS,
  HC,
  REG,
  WORLD,
  SITES,
  KFIRES,
  LAMPS,
  THORNS,
  STONESETS,
  IVEG,
  V,
  CUT,
  CAM,
  TIME,
  INPUT,
  teleportParty,
  fixPartyY,
  player: () => player,
  PARTY,
  CHARS,
  UI,
  renderer,
  scene,
  camera,
  fadeGroups,
  emitters,
  PHYS,
  UG,
  UGP,
  UGR,
  UGM,
  SU,
  MOUTH,
  terrainH,
  groundAt,
  ANIMALS,
  G: () => G,
  q,
  qSet,
  flag,
  setFlag,
  DLG,
  SCENE,
  COMBAT,
  MAGIC,
  STORY,
  STATE,
  FINALE,
  DARK,
  QUESTS,
  TALK,
  SPOTS,
  INTERACT,
  HATS,
  WISPS,
  BREAKABLES,
  REVEALS,
  CLOCK,
  fireById,
  setFireLit,
  cast,
  learn,
  giveSpark,
  giveHat,
  kindleFire,
  drawFlame,
  sceneField,
  askField,
  endGame,
  applyNPCState,
  placeFieldCrowd,
  FIELD,
  startTalk,
  interact,
  dlgAdvance,
  pickChoice,
  startGame,
  fastTravel,
  spawnEnemy,
  spawnBoss,
  killEnemy,
  hurtEnemy,
  N,
  AUDIO,
  walkTo: (x: number, z: number) => {
    INPUT.target = new V3(x, player.y, z);
    INPUT.goal = null;
  },
  sim: debugSim,
  KEYS,
  pipTest: pip,
  ugRegionAt,
  ugZoneAt,
  inCarve,
  AREAS: AREAS,
  AK: AK,
  EDITOR,
  aparse: aparse,
  aserialize: aserialize,
  AREA_EXAMPLE: AREA_EXAMPLE,
  areaTemplate: areaTemplate,
  editOpen: EDITOR.open,
  editClose: EDITOR.close,
  edGround: EDITOR.ground,
  edPick: EDITOR.pick,
  edScreen: EDITOR.screen,
  edSetTool: EDITOR.setTool,
  edPlaceAt: EDITOR.placeAt,
  edAreaAt: EDITOR.areaAt,
  edUndo: EDITOR.undo,
  raiseStones,
  WATER_Y,
  castWisp,
  BASEVEG,
  PADS,
  PATHS,
  BUILDINGS,
  DOORS,
  SMOKES,
  FIRES,
  ANIMS,
  terrainRefresh,
  refreshGrass,
  run: debugRun,
  render: () => {
    renderer.render(scene, camera);
    return 1;
  },
};
