
// ---- per-frame --------------------------------------------------------------------------------------------------------------
function updateMagic(dt: number, t: number): void {
  for (const k in MAGIC.cd) if (MAGIC.cd[k] > 0) MAGIC.cd[k] -= dt;
  updateLantern(dt, t);
  updateDrawing(dt);
  updateWisps(dt, t);
  updateRings(dt);
  updateFires(dt, t);
  updateStones(dt);
  updateThorns(dt);
  updateReveal(dt);
  // a lantern that runs dry slowly gathers a spark or two of its own
  if (G.flags.lantern && G.flame < 2) G.flame = Math.min(2, G.flame + dt / 9);
}
