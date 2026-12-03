const MAX_FRAME_SECONDS = 0.05;
const MIN_FRAME_SECONDS = 0.0005;
const DARKNESS_RATE = 1.4;

let last = performance.now();

function windStrength(t: number): number {
  return 0.75 + 0.35 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.53 + 1.3);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (window.__hold) {
    last = now;
    return;
  }
  const dt = Math.min(MAX_FRAME_SECONDS, Math.max(MIN_FRAME_SECONDS, (now - last) / 1000));
  last = now;
  const t = (SU.uTime.value += dt);
  SU.uWind.value = windStrength(t);
  applyTime(dt);
  if (READY) step(dt, t);
  else updateCamera(dt);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  adaptResolution(dt);
}

// The simulation proper. While the editor is open the story and combat stand still.
const _focus0 = new V3(0, 0, 0);
function step(dt: number, t: number): void {
  if (UI.paused) {
    updateCamera(dt);
    UI.update(dt, t);
    return;
  }
  updateWaits(dt);
  if (!EDITOR.active) updateClock(dt);
  updateMovers(dt);
  updatePlayer(dt);
  updateCompanions(dt);
  updateNPCs(dt, t);
  updateAnimals(dt, t);
  updateDoors(dt);
  updateCutaway(dt);
  updateUnderground(dt);
  if (G.started && !EDITOR.active) {
    updateMagic(dt, t);
    updateEnemies(dt, t);
    storyUpdate(dt, t);
  } else if (EDITOR.active) updateFires(dt, t);
  if (EDITOR.active) INTERACT.cur = null;
  else updateInteract();
  updateCamera(dt);
  updateOcclusionUniforms();
  DARK.k = dampf(DARK.k, DARK.to, DARKNESS_RATE, dt);
  updateLights(dt, t);
  updateEffects(dt, t);
  PS.n.update(dt, t);
  PS.a.update(dt, t);
  updateGlows(t);
  for (const a of ANIMS) a(dt, t);
  updateSun(CAM.intro ? _focus0 : CAM.tgt);
  AUDIO.update(dt);
  if (EDITOR.active) EDITOR.update(dt, t);
  UI.update(dt, t);
}
