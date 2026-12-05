import * as THREE from "three";
import { glowMat } from "../game/three/materials";
import { discTexture } from "../game/three/textures";
import { FLASH } from "./model";

/** Muzzle flashes, laser beams, welding sparks, smoke and floating hearts: short-lived sprites in a viewer's scene. */
export class Glows {
  readonly group = new THREE.Group();
  private live: {
    o: THREE.Object3D;
    mat: THREE.Material;
    life: number;
    age: number;
    rise: number;
    grow: number;
    alpha: number;
    late: boolean;
  }[] = [];
  private static beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -0.5);

  /** A soft flash at `at`, `size` tiles across; `rise` (tiles/s) floats it up, fading late (a heart). */
  flash(
    at: THREE.Vector3,
    size: number,
    tint = FLASH,
    life = 0.09,
    rise = 0,
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: discTexture(),
      color: tint,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.sprite(mat, at, size, {
      life,
      rise,
      grow: rise ? 0 : 6,
      alpha: 1,
      late: rise > 0,
    });
  }

  /** A puff of smoke (or dust, or steam) at `at`, drifting up and spreading as it fades. */
  smoke(
    at: THREE.Vector3,
    size: number,
    tint: number,
    alpha = 0.55,
    life = 1.6,
  ): void {
    const mat = new THREE.SpriteMaterial({
      map: discTexture(),
      color: tint,
      depthWrite: false,
      transparent: true,
    });
    this.sprite(mat, at, size, {
      life,
      rise: 0.45,
      grow: 0.9,
      alpha,
      late: false,
    });
  }

  /** A laser beam from `at` along `dir` (unit), `len` tiles. */
  beam(
    at: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    tint: number,
    width = 0.025,
  ): void {
    const mat = glowMat(tint, 0.9);
    const m = new THREE.Mesh(Glows.beamGeo, mat);
    m.position.copy(at);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    m.scale.set(width, width, len);
    this.add(m, mat, { life: 0.14, rise: 0, grow: 0, alpha: 0.9, late: false });
    this.flash(at, width * 9, tint, 0.12);
  }

  private sprite(
    mat: THREE.SpriteMaterial,
    at: THREE.Vector3,
    size: number,
    o: {
      life: number;
      rise: number;
      grow: number;
      alpha: number;
      late: boolean;
    },
  ): void {
    const s = new THREE.Sprite(mat);
    s.position.copy(at);
    s.scale.setScalar(size);
    this.add(s, mat, o);
  }

  private add(
    o: THREE.Object3D,
    mat: THREE.Material,
    g: {
      life: number;
      rise: number;
      grow: number;
      alpha: number;
      late: boolean;
    },
  ): void {
    this.group.add(o);
    this.live.push({ o, mat, age: 0, ...g });
  }

  update(dt: number): void {
    this.live = this.live.filter((g) => {
      g.age += dt;
      const k = g.age / g.life;
      if (k >= 1) {
        this.group.remove(g.o);
        g.mat.dispose();
        return false;
      }
      g.mat.opacity = g.alpha * (g.late ? Math.min(1, (1 - k) * 2.5) : 1 - k);
      g.o.position.y += g.rise * dt;
      if (g.grow) g.o.scale.multiplyScalar(1 + g.grow * dt);
      return true;
    });
  }

  clear(): void {
    for (const g of this.live) {
      this.group.remove(g.o);
      g.mat.dispose();
    }
    this.live = [];
  }
}
