import * as THREE from "three";
import { PI, clamp, lerp, M } from "../kit.js";

const TAPE_SECONDS = 1.8;

export interface MeasuringTape {
  /** Wrap her again. */
  start(): void;
  sync(deltaTime: number): void;
}

/** Two yellow bands hang on her body: one wraps her girth, then a second goes over the top, ground to ground. */
export function createMeasuringTape(
  body: THREE.Group,
  fruitTop: number,
): MeasuringTape {
  const material = M(0xf2c14e, { emissive: 0x6a4a00, emissiveIntensity: 0.5 });
  const girth = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.03, 4, 48).rotateX(PI / 2),
    material,
  );
  const over = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.03, 4, 32, PI),
    material,
  );
  girth.visible = over.visible = false;
  body.add(girth, over);
  let progress = 1;

  return {
    start() {
      progress = 0;
    },
    sync(deltaTime) {
      if (progress >= 1) return;
      progress = Math.min(1, progress + deltaTime / TAPE_SECONDS);
      const k = progress;
      girth.visible = k < 0.95;
      over.visible = k > 0.45 && k < 0.98;
      girth.position.y = fruitTop * 0.42;
      girth.scale.setScalar(lerp(0.25, 1.03, Math.min(1, k * 2.2)));
      girth.rotation.y = k * 6;
      over.position.y = fruitTop * 0.42;
      over.scale.set(1.03, 1.06, 1.03);
      over.rotation.set(
        0,
        PI / 2,
        lerp(-PI / 2, 0, clamp((k - 0.45) / 0.4, 0, 1)),
      );
      if (k >= 1) girth.visible = over.visible = false;
    },
  };
}
