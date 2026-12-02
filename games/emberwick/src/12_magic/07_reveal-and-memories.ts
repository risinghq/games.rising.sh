// ---- reveal: hidden geometry (pattern id + 100) and JS revealables -----------------------------------------------------
function updateReveal(dt: number): void {
  const r = MAGIC.rev;
  if (r.t !== null && r.t !== undefined && r.t < 18) {
    r.t += dt;
    const rad = Math.min(14, 0.6 + r.t * 26),
      k = r.t < 14 ? 1 : 1 - (r.t - 14) / 4;
    SU.uRev.value.set(r.x, r.z, rad, Math.max(0, k));
    for (const v of REVEALS) {
      const d = Math.hypot(v.x - r.x, v.z - r.z);
      v.show(d < rad + (v.r || 0) ? Math.max(0, k) : 0, r);
    }
  } else if (SU.uRev.value.w !== 0) {
    SU.uRev.value.w = 0;
    for (const v of REVEALS) v.show(0, r);
  }
}

// ---- memories: some flames remember what they saw ---------------------------------------------------------------------------
function playMemory(f: RegionKFire): void {
  const M: RulesMemory | undefined = MEMORIES[f.memory as string];
  if (!M || SCENE.active) return;
  G.seen["mem_" + f.memory] = true;
  cutscene("memory", async () => {
    UI.vision(true);
    AUDIO.vision?.();
    AUDIO.forcedMood = "hush";
    UI.toast("A memory", "Old fire remembers what it saw\u2026", "spell", 2.5);
    await wait(0.6);
    await M.play(f);
    UI.vision(false);
    AUDIO.forcedMood = null;
    await wait(0.5);
    CAM.focus = null;
    if (M.after) await M.after(f);
  });
}
const ECHO_MAT = new THREE.MeshBasicMaterial({
  color: 0x5aa8f0,
  transparent: true,
  opacity: 0.38,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
function makeEcho(o: ActorNpcSpec): Character {
  const pm = PART_MAT;
  PART_MAT = ECHO_MAT;
  const c = new Character({ ...o, free: true, talk: false });
  PART_MAT = pm;
  c.rig.root.traverse((m: THREE.Object3D) => {
    if (m instanceof THREE.Mesh) {
      m.material = m.material === blobMat ? m.material : ECHO_MAT;
      m.castShadow = false;
    }
  });
  c.rig.blob.visible = false;
  c.ghost = true;
  c.echo = true;
  return c;
}
function removeEcho(c: Character): void {
  scene.remove(c.root);
  const i = CHARS.indexOf(c);
  if (i >= 0) CHARS.splice(i, 1);
}
