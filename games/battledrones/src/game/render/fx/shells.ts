import * as THREE from "three";
import type { Projectile } from "../../../sim/types";
import { ModelBuilder } from "../../three/builder";
import { GM_D } from "../../three/model-kit";
import { modelMesh } from "../../three/models";
import { AIR_H, type P3, type View } from "../../three/view";
import { TRAIL } from "./emitters";
import { trailStep } from "./trail";

let shellGeo: THREE.BufferGeometry | null = null;
const last = new THREE.Vector3();

function shellGeometry(): THREE.BufferGeometry {
  if (shellGeo) return shellGeo;
  const b = new ModelBuilder();
  b.sphere(0.06, [0, 0, 0], GM_D, { w: 7, h: 5, scale: [1, 1, 1.5] });
  return (shellGeo = b.build());
}

/** The sim's slow projectiles on show: shells arc, bombs fall. */
export class ShellsView {
  /**
   * Where a slow shell fired by unit `sourceId` leaves its barrel, if not
   * from the usual low launch point (a Goliath's shoulder mortars, set by the
   * entity renderer): read once, as the shell appears.
   */
  from: ((sourceId: number) => P3 | null) | null = null;
  private readonly shells = new Map<number, THREE.Mesh>();

  constructor(private readonly v: View) {}

  /** Draw `list` at `alpha` of the way from the positions in `prev` to the sim's current ones. */
  draw(
    list: Projectile[],
    alpha: number,
    prev: Map<number, { x: number; y: number }>,
  ): void {
    const t = this.v.terrain;
    const step = trailStep(this.v) * 1.4;
    for (const m of this.shells.values()) m.userData.seen = false;
    for (const p of list) {
      let m = this.shells.get(p.id);
      if (!m) {
        m = modelMesh(shellGeometry());
        m.userData.acc = 0;
        m.userData.fresh = true;
        // (a Goliath's mortar shell leaves its shoulder pod: high up and off to one side)
        const from = !p.fromAir ? (this.from?.(p.sourceId) ?? null) : null;
        m.userData.dx = from ? from.x - p.sx : 0;
        m.userData.dy = from ? from.y - p.sy : 0;
        m.userData.lift = from
          ? Math.max(0.55, from.h - t.surfaceAt(p.sx, p.sy))
          : 0.55;
        this.v.scene.add(m);
        this.shells.set(p.id, m);
      }
      m.userData.seen = true;
      const pp = prev.get(p.id) ?? p;
      let x = pp.x + (p.x - pp.x) * alpha;
      let y = pp.y + (p.y - pp.y) * alpha;
      const total = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1;
      const k = Math.min(1, Math.hypot(x - p.sx, y - p.sy) / total);
      const g0 = t.surfaceAt(p.sx, p.sy);
      const g1 = t.surfaceAt(p.tx, p.ty);
      let h: number;
      if (p.fromAir) h = g0 + AIR_H * (1 - k) * (1 - k * 0.2) + (g1 - g0) * k;
      else
        h =
          g0 +
          (m.userData.lift as number) * (1 - k) +
          (g1 - g0) * k +
          4 * k * (1 - k) * Math.min(2.2, total * 0.32);
      x += (m.userData.dx as number) * (1 - k);
      y += (m.userData.dy as number) * (1 - k);
      last.copy(m.position);
      m.position.set(x, h, y);
      const fresh = m.userData.fresh as boolean;
      m.userData.fresh = false;
      const moved = fresh ? 0 : last.distanceTo(m.position);
      if (moved > 1e-4)
        m.lookAt(
          2 * m.position.x - last.x,
          2 * m.position.y - last.y,
          2 * m.position.z - last.z,
        );
      if (!p.fromAir && moved > 0) {
        let acc = (m.userData.acc as number) + moved;
        while (acc >= step) {
          acc -= step;
          const s = 1 - acc / moved;
          this.v.particles.emit(
            TRAIL,
            last.x + (x - last.x) * s,
            last.z + (y - last.z) * s,
            last.y + (h - last.y) * s,
            1,
          );
        }
        m.userData.acc = acc;
      }
    }
    for (const [id, m] of this.shells)
      if (!m.userData.seen) {
        this.v.scene.remove(m);
        this.shells.delete(id);
      }
  }
}
