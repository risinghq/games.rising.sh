import * as THREE from "three";
import type { Tree } from "../types.js";
import type { MoodValues } from "./mood.js";

const SMALL_SCREEN = 700;
/** How far from the tree the sun sits along its direction. */
const SUN_DISTANCE = 70;
/** Moods were tuned for three.js before r155; physical lights need pi times the intensity to look the same. */
const LEGACY_LIGHT_SCALE = Math.PI;

/** Sky-and-ground fill light plus one shadow-casting sun. */
export class Lighting {
  private readonly hemisphere = new THREE.HemisphereLight(
    0xffffff,
    0x444444,
    0.8,
  );
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2);

  constructor(scene: THREE.Scene) {
    this.sun.castShadow = true;
    const small =
      Math.min(window.innerWidth, window.innerHeight) < SMALL_SCREEN;
    const map = small ? 1024 : 2048;
    this.sun.shadow.mapSize.set(map, map);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    scene.add(this.hemisphere, this.sun, this.sun.target);
  }

  update(m: MoodValues): void {
    this.hemisphere.color.copy(m.hemiSky);
    this.hemisphere.groundColor.copy(m.hemiGround);
    this.hemisphere.intensity = m.hemiInt * LEGACY_LIGHT_SCALE;
    this.sun.color.copy(m.sunCol);
    this.sun.intensity = m.sunInt * LEGACY_LIGHT_SCALE;
    this.sun.position
      .copy(this.sun.target.position)
      .addScaledVector(m.sunDir, SUN_DISTANCE);
  }

  /** Aim the sun at the tree and size its shadow camera to the crown. */
  fitToTree(tree: Tree): void {
    const radius = Math.max(tree.crownR + 1.2, tree.H * 0.55) + 2.2;
    this.sun.target.position.set(0, tree.H * 0.45, 0);
    const cam = this.sun.shadow.camera;
    cam.left = -radius;
    cam.right = radius;
    cam.top = radius;
    cam.bottom = -radius;
    cam.near = 1;
    cam.far = 160;
    cam.updateProjectionMatrix();
  }
}
