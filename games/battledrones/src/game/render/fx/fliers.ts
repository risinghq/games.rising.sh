import * as THREE from "three";
import { ModelBuilder } from "../../three/builder";
import { glowMat, modelMat } from "../../three/materials";
import type { P3, View } from "../../three/view";
import { EXHAUST_PUFF, TRAIL } from "./emitters";
import { trailStep } from "./trail";

/** A purely visual projectile (tracer, rocket, missile) flying for `dur` ms. */
interface Flier {
  obj: THREE.Object3D;
  a: P3;
  b: P3;
  /** Bezier control point (missiles curve), else null. */
  c: P3 | null;
  t: number;
  dur: number;
  trail: boolean;
  /** Distance flown since the last trail puff (tiles). */
  acc: number;
  onHit?: () => void;
}

const tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
let tracerMat: THREE.MeshBasicMaterial | null = null;
let missileGeo: THREE.BufferGeometry | null = null;
/** Tracers stay at least this many CSS px thick and long, so they still read zoomed out. */
const TRACER_MIN_W = 1.7;
const TRACER_MIN_L = 13;
const heading = new THREE.Vector3();

function missileGeometry(): THREE.BufferGeometry {
  if (missileGeo) return missileGeo;
  const b = new ModelBuilder();
  // built pointing +Z (Object3D.lookAt aims +Z at the target)
  b.tube(0.022, 0.2, 6, [0, 0, 0], 0xd9dde3);
  b.cone(0.022, 0.06, 6, [0, 0, 0.13], 0xc84a3a, { rot: [Math.PI / 2, 0, 0] });
  b.box(0.07, 0.006, 0.04, [0, 0, -0.08], 0x7c8490);
  b.box(0.006, 0.07, 0.04, [0, 0, -0.08], 0x7c8490);
  b.sphere(0.025, [0, 0, -0.11], 0xffd27a, { glow: 1, w: 5, h: 3 });
  return (missileGeo = b.build());
}

function place(o: THREE.Object3D, at: P3, toward: P3): void {
  o.position.set(at.x, at.h, at.y);
  o.lookAt(toward.x, toward.h, toward.y);
}

/** The tracers, rockets and missiles in the air, flown from a point to a point; each lands by calling its `onHit`. */
export class Fliers {
  private flying: Flier[] = [];

  constructor(private readonly v: View) {
    tracerMat ??= glowMat(0xffe2a0, 1);
  }

  tracer(from: P3, to: P3, scale: number, onHit?: () => void): void {
    const d = Math.hypot(to.x - from.x, to.y - from.y, to.h - from.h);
    const m = new THREE.Mesh(tracerGeo, tracerMat!);
    // zoomed out, a true-to-scale tracer is thinner than a pixel: keep it legible
    const wpp = this.v.rig.worldPerPx(from.x, from.y, from.h);
    const w = Math.max(0.035 * scale, TRACER_MIN_W * wpp) / 0.035;
    m.scale.set(w, w, Math.max(0.32 * scale, TRACER_MIN_L * wpp));
    m.renderOrder = 7;
    this.v.scene.add(m);
    this.flying.push({
      obj: m,
      a: from,
      b: to,
      c: null,
      t: 0,
      dur: Math.min(180, Math.max(50, d * 22)),
      trail: false,
      acc: 0,
      onHit,
    });
    place(m, from, to);
  }

  /** A rocket flies straight and low; a missile (`curve`) arcs to one side and high. */
  missile(
    from: P3,
    to: P3,
    dur: number,
    curve: boolean,
    onHit?: () => void,
  ): void {
    const m = new THREE.Mesh(missileGeometry(), modelMat("normal"));
    m.userData.model = true;
    this.v.scene.add(m);
    let c: P3;
    if (curve) {
      const k = (Math.random() - 0.5) * 0.6;
      c = {
        x: (from.x + to.x) / 2 - (to.y - from.y) * k,
        y: (from.y + to.y) / 2 + (to.x - from.x) * k,
        h: Math.max(from.h, to.h) + 0.6,
      };
    } else
      c = {
        x: (from.x + to.x) / 2,
        y: (from.y + to.y) / 2,
        h: Math.max(from.h, to.h) + 0.25,
      };
    this.flying.push({
      obj: m,
      a: from,
      b: to,
      c,
      t: 0,
      dur,
      trail: true,
      acc: 0,
      onHit,
    });
    place(m, from, to);
  }

  update(dtMs: number): void {
    let kept = 0;
    const pos = heading;
    const pt = this.v.particles;
    const step = trailStep(this.v);
    for (const f of this.flying) {
      f.t += dtMs;
      const k = Math.min(1, f.t / f.dur);
      let x: number;
      let y: number;
      let h: number;
      if (f.c) {
        const a = (1 - k) * (1 - k);
        const b = 2 * (1 - k) * k;
        const c = k * k;
        x = a * f.a.x + b * f.c.x + c * f.b.x;
        y = a * f.a.y + b * f.c.y + c * f.b.y;
        h = a * f.a.h + b * f.c.h + c * f.b.h;
      } else {
        x = f.a.x + (f.b.x - f.a.x) * k;
        y = f.a.y + (f.b.y - f.a.y) * k;
        h = f.a.h + (f.b.h - f.a.h) * k;
      }
      pos.set(x, h, y);
      const moved = pos.distanceTo(f.obj.position);
      if (moved > 1e-4)
        f.obj.lookAt(
          pos.x + (pos.x - f.obj.position.x),
          pos.y + (pos.y - f.obj.position.y),
          pos.z + (pos.z - f.obj.position.z),
        );
      if (f.trail && dtMs > 0) {
        // a puff per stretch flown, laid back along the path, so the trail is as dense at 30 fps as at 60
        const ox = f.obj.position.x;
        const oy = f.obj.position.y;
        const oz = f.obj.position.z;
        f.acc += moved;
        while (f.acc >= step) {
          f.acc -= step;
          const s = moved > 0 ? 1 - f.acc / moved : 1;
          pt.emit(
            TRAIL,
            ox + (pos.x - ox) * s,
            oz + (pos.z - oz) * s,
            oy + (pos.y - oy) * s,
            1,
          );
        }
        pt.emit(EXHAUST_PUFF, x, y, h, 1);
      }
      f.obj.position.copy(pos);
      if (k >= 1) {
        this.v.scene.remove(f.obj);
        f.onHit?.();
      } else this.flying[kept++] = f;
    }
    this.flying.length = kept;
  }
}
