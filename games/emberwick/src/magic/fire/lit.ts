import { KFIRES } from "../../core/kfires.js";
import type { RegionKFire } from "../../core/kfires.js";
import { UG } from "../../under/state.js";
import { burst } from "../../systems/particles.js";
import { CUT } from "../../systems/cutaway.js";
import { G } from "../../state.js";
import { AUDIO } from "../../audio/audio.js";

export function setFireLit(f: RegionKFire, lit: boolean, quiet = false): void {
  f.lit = !!lit;
  if (f.mesh) f.mesh.visible = f.lit;
  if (f.e) f.e.on = f.lit ? 1 : 0;
  if (!quiet) {
    G.fires[f.id] = f.lit;
    if (f.lit) {
      burst(f.x, f.y + 0.2, f.z, 26);
      AUDIO.whoosh?.(f.kind);
    }
  }
}
export function fireById(id: string): RegionKFire | undefined {
  return KFIRES.find((f) => f.id === id);
}
export function updateFires(_dt: number, t: number): void {
  for (const f of KFIRES) {
    if (!f.mesh || !f.lit) continue;
    let vis = true;
    if (f.ug) vis = UG.ugShown;
    else if (UG.surfHidden || UG.dir > 0) vis = false;
    else if (CUT.enabled && f.b && CUT.b === f.b && f.f! > CUT.f) vis = false;
    f.mesh.visible = vis;
    if (vis) {
      const k =
          1 +
          Math.sin(t * 9 + f.base! * 10) * 0.07 +
          Math.sin(t * 13.7 + f.base! * 4) * 0.05,
        sc = f.small ? 0.35 : 1;
      f.mesh.scale.set(sc, k * f.base! * sc, sc);
    }
  }
}
