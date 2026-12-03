// A small debug surface, used by the engine panel, the tests and the console.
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
async function debugRun(sec: number, o: EditorRunOptions = {}): Promise<EditorRunResult> {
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
  AREAS: EmberwickAreas.API.areas,
  AK: EmberwickAreas.API.kinds,
  EDITOR,
  aparse: EmberwickAreas.API.parse,
  aserialize: EmberwickAreas.API.serialize,
  AREA_EXAMPLE: EmberwickAreas.API.example,
  areaTemplate: EmberwickAreas.API.template,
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
