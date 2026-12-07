import * as THREE from "three";
import { PI } from "../../core/shared.js";
import { scene } from "../../registry/scene.js";
import { ENEMY } from "../../registry/combat.js";
import { type GloamMaterial, gloamMaterial } from "./gloam-material.js";

export const GL_GEO = {
  body: new THREE.IcosahedronGeometry(1, 2),
  eye: new THREE.SphereGeometry(1, 8, 6),
};
export const EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xd8f0ff });
export const BOSS_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xffe0a0 });

const BOTH_SIDES = [-1, 1];

// Shade: a robed lathe body with two glowing eyes and two reaching arms.
const SHADE_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.42, 0.08],
  [0.5, 0.5],
  [0.4, 1.1],
  [0.3, 1.5],
  [0.36, 1.75],
  [0.3, 2.0],
  [0.001, 2.1],
];
const SHADE_LATHE_SEGMENTS = 12;
const SHADE_EYE_SCALE = 0.055;
const SHADE_EYE_SPREAD = 0.12;
const SHADE_EYE_HEIGHT = 1.82;
const SHADE_EYE_FORWARD = 0.3;
const SHADE_ARM = {
  radius: 0.12,
  length: 1.1,
  sides: 6,
  spread: 0.52,
  height: 1.1,
  forward: 0.1,
  tilt: 0.5,
};

// Gloamling: a squashed blob dragging a tail, with two eyes. Sizes scale with stats.size.
const GLOAMLING_BODY_STRETCH = 1.1;
const GLOAMLING_TAIL = {
  radius: 0.7,
  length: 2.2,
  sides: 8,
  pitch: PI / 2 + 0.3,
  drop: -0.05,
  behind: -1.2,
};
const GLOAMLING_EYE = { scale: 0.16, spread: 0.38, height: 0.2, forward: 0.86 };

function addShadeParts(g: THREE.Group, mat: THREE.ShaderMaterial): void {
  const profile = SHADE_PROFILE.map(
    ([radius, height]) => new THREE.Vector2(radius, height),
  );
  g.add(
    new THREE.Mesh(new THREE.LatheGeometry(profile, SHADE_LATHE_SEGMENTS), mat),
  );
  for (const side of BOTH_SIDES) {
    const eye = new THREE.Mesh(GL_GEO.eye, EYE_MAT);
    eye.scale.setScalar(SHADE_EYE_SCALE);
    eye.position.set(
      side * SHADE_EYE_SPREAD,
      SHADE_EYE_HEIGHT,
      SHADE_EYE_FORWARD,
    );
    g.add(eye);
  }
  for (const side of BOTH_SIDES) {
    const arm = new THREE.Mesh(
      new THREE.ConeGeometry(
        SHADE_ARM.radius,
        SHADE_ARM.length,
        SHADE_ARM.sides,
      ),
      mat,
    );
    arm.position.set(
      side * SHADE_ARM.spread,
      SHADE_ARM.height,
      SHADE_ARM.forward,
    );
    arm.rotation.z = side * SHADE_ARM.tilt;
    g.add(arm);
  }
}

function addGloamlingParts(
  g: THREE.Group,
  mat: THREE.ShaderMaterial,
  size: number,
): void {
  const body = new THREE.Mesh(GL_GEO.body, mat);
  body.scale.set(size, size * GLOAMLING_BODY_STRETCH, size);
  g.add(body);

  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(
      size * GLOAMLING_TAIL.radius,
      size * GLOAMLING_TAIL.length,
      GLOAMLING_TAIL.sides,
    ),
    mat,
  );
  tail.rotation.x = GLOAMLING_TAIL.pitch;
  tail.position.set(0, GLOAMLING_TAIL.drop, size * GLOAMLING_TAIL.behind);
  g.add(tail);

  for (const side of BOTH_SIDES) {
    const eye = new THREE.Mesh(GL_GEO.eye, EYE_MAT);
    eye.scale.setScalar(size * GLOAMLING_EYE.scale);
    eye.position.set(
      side * size * GLOAMLING_EYE.spread,
      size * GLOAMLING_EYE.height,
      size * GLOAMLING_EYE.forward,
    );
    g.add(eye);
  }
}

export function makeGloamMesh(type: string): {
  g: THREE.Group;
  mat: GloamMaterial;
} {
  const stats = ENEMY[type] || ENEMY.gloamling;
  const g = new THREE.Group();
  const mat = gloamMaterial();
  if (type === "shade") addShadeParts(g, mat);
  else addGloamlingParts(g, mat, stats.size);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  scene.add(g);
  return { g, mat };
}
