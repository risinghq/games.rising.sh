import * as THREE from "three";
import { PI, lerp, damp, M, C, part, CYL8 } from "../kit.js";
import { SAIL, sailY } from "../world/index.js";
import type { GiantContext } from "./types.js";

const FURLED_SCALE = 0.02;

/** The shade sail: cloth stretched over the posts, rolling out from its furled west edge. */
export function createShadeSail({ root }: GiantContext) {
  const size = SAIL.h * 2;
  const geometry = new THREE.PlaneGeometry(size, size, 6, 6);
  geometry.rotateX(-PI / 2);
  const positions = geometry.attributes.position;
  if (positions) {
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) / size + 0.5;
      const v = positions.getZ(i) / size + 0.5;
      positions.setY(
        i,
        sailY(u, v) - 0.2 * Math.sin(u * PI) * Math.sin(v * PI),
      );
    }
  }
  geometry.translate(SAIL.h, 0, 0); // pivot on the furled edge
  geometry.computeVertexNormals();
  const sail = part(
    geometry,
    M(0xece5d3, { side: THREE.DoubleSide }),
    [SAIL.x - SAIL.h, 0, SAIL.z],
    [1, 1, 1],
    [0, 0, 0],
    root,
  );
  part(
    CYL8,
    C(0xe2dac6),
    [SAIL.x - SAIL.h + 0.12, sailY(0, 0.5) - 0.05, SAIL.z],
    [0.12, size, 0.12],
    [PI / 2, 0, 0],
    root,
  );

  return {
    sync(shaded: boolean | undefined, deltaTime: number) {
      sail.scale.x = lerp(
        sail.scale.x,
        shaded ? 1 : FURLED_SCALE,
        damp(deltaTime, 4),
      );
      sail.visible = sail.scale.x > 0.05;
    },
  };
}
