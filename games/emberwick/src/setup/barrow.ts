import { R, clamp, rnd } from "../core/shared.js";
import { scene } from "../registry/scene.js";
import { UGM, UGP } from "../under/state.js";
import { PS, _pc } from "../systems/particles.js";
import { CAM } from "../registry/cam.js";
import { UI } from "../registry/ui.js";
import { G, saveGame } from "../state.js";
import { AUDIO } from "../audio/audio.js";
import { STORY } from "../world/shared-types-helpers.js";

// ---- the barrow slab, the crypt wall ----------------------------------------------------------------------------
export function openSlab(quiet?: boolean): void {
  const s = STORY.slab;
  if (!s) return;
  G.flags.slabOpen = true;
  if (s.open) return;
  s.open = true;
  s.col.off = true;
  if (quiet) {
    s.mesh.visible = false;
    return;
  }
  s.t = 0;
  AUDIO.crash?.();
  CAM.shake = 0.6;
}
export function updateSlab(dt: number): void {
  const s = STORY.slab;
  if (!s || s.t === null || s.t === undefined) return;
  s.t += dt;
  const u = clamp(s.t / 2.6, 0, 1);
  s.mesh.position.y = s.y0 - u * 3.1 + Math.sin(s.t * 40) * 0.01 * (1 - u);
  if (R() < dt * 30 * (1 - u))
    PS.n.spawn(
      s.mesh.position.x + rnd(-0.3, 0.3),
      s.y0 + 0.1,
      s.mesh.position.z + rnd(-1.3, 1.3),
      rnd(-0.5, 0.5),
      rnd(0.5, 1.5),
      rnd(-0.5, 0.5),
      rnd(0.6, 1.2),
      0.25,
      0.8,
      _pc.set(0x9a9488),
      0.5,
      0,
      { grav: 3 },
    );
  if (u >= 1) {
    s.t = null;
    s.mesh.visible = false;
  }
}
export function dispelCryptWall(quiet?: boolean): void {
  const w = UGP.cryptWall;
  if (!w) return;
  G.flags.cryptWall = true;
  w.col.off = true;
  const i = UGM.indexOf(w.mesh);
  if (i >= 0) UGM.splice(i, 1);
  scene.remove(w.mesh);
  if (!quiet) {
    AUDIO.chime?.(4);
    UI.toast(
      "The wall was never there",
      "Reveal showed it for what it was: an old ward, and nothing more.",
      "spell",
    );
    saveGame();
  }
}
