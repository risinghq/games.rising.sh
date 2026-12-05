// The sea off the beach: a translucent side wall and a rolling surface at y -0.88 (season and mischief float things on it).
import * as THREE from "three";
import { PI, M, BOX } from "../kit.js";
import { SHORE_E } from "./terrain.js";
import type { Stage } from "./stage.js";

export const SEA_Y = -0.88;

export function buildSea({ root }: Stage) {
  const side = new THREE.Mesh(
    BOX,
    M(0x7aaba6, { transparent: true, opacity: 0.55, depthWrite: false }),
  );
  side.position.set((SHORE_E + 20) / 2, -1.43, 4.5);
  side.scale.set(20 - SHORE_E, 0.94, 31);
  root.add(side);

  const geo = new THREE.PlaneGeometry(10, 31, 20, 62);
  geo.rotateX(-PI / 2);
  geo.translate(15, SEA_Y, 4.5);
  const rest = geo.getAttribute("position").array.slice();
  const material = M(0x8cbdb6, {
    transparent: true,
    opacity: 0.9,
    roughness: 0.35,
  });
  const surface = new THREE.Mesh(geo, material);
  surface.receiveShadow = true;
  root.add(surface);

  return {
    /** Tints the surface (the sky's water colour). */
    material,
    roll(t: number) {
      const p = geo.getAttribute("position"),
        a = p.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i] ?? 0,
          z = a[i + 2] ?? 0;
        a[i + 1] =
          (rest[i + 1] ?? 0) +
          Math.sin(x * 1.3 + t * 1.2) * 0.05 +
          Math.sin(z * 0.9 - t * 0.9 + x * 0.4) * 0.04;
      }
      p.needsUpdate = true;
    },
  };
}
