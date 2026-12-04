import * as THREE from "three";
import { RNG, TAU, UP, V3, fbm1 } from "../util.js";
import type { MoodValues } from "./mood.js";

/* The far scenery: three rings of hills and bands of tiny trees in front of them. */

/** Radius, ridge height and noise seed offset of each ring, nearest first. */
const RINGS = [
  { radius: 105, amp: 7 },
  { radius: 165, amp: 13 },
  { radius: 255, amp: 24 },
] as const;

const RING_SEGMENTS = 180;
const FAR_TREES = 260;

/** A ribbon around the origin whose top edge follows fractal noise. */
function ridge(ring: number): THREE.Mesh {
  const { radius, amp } = RINGS[ring]!;
  const pos: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= RING_SEGMENTS; j++) {
    const a = (j / RING_SEGMENTS) * TAU;
    const h =
      1.5 +
      amp *
        Math.pow(fbm1(a * (3 + ring * 1.7) + ring * 11.3, 31 + ring * 5), 1.6) *
        1.6;
    const x = Math.sin(a) * radius,
      z = Math.cos(a) * radius;
    pos.push(x, -3, z, x, h, z);
    if (j < RING_SEGMENTS) {
      const b = j * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: 0x556644, side: THREE.DoubleSide }),
  );
}

/** Clumps of cones and blobs scattered along a few arcs at the foot of the hills. */
function farForest(): {
  conifers: THREE.InstancedMesh;
  broad: THREE.InstancedMesh;
} {
  const r = new RNG(808);
  const cone = new THREE.ConeGeometry(1, 1, 6);
  cone.translate(0, 0.5, 0);
  const ball = new THREE.IcosahedronGeometry(1, 0);
  ball.translate(0, 0.9, 0);
  const conifers = new THREE.InstancedMesh(
    cone,
    new THREE.MeshBasicMaterial({ color: 0x334433 }),
    FAR_TREES,
  );
  const broad = new THREE.InstancedMesh(
    ball,
    new THREE.MeshBasicMaterial({ color: 0x334433 }),
    FAR_TREES,
  );
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new V3(),
    p = new V3();
  let nConifers = 0,
    nBroad = 0;
  for (let band = 0; band < 7; band++) {
    const a0 = r.range(0, TAU),
      span = r.range(0.25, 0.7),
      d0 = r.range(70, 112),
      isConifer = r.chance(0.5);
    for (let i = 0; i < 40; i++) {
      const a = a0 + r.range(0, span),
        d = d0 + r.range(-5, 5),
        h = r.range(2.6, 5.2);
      p.set(Math.sin(a) * d, 0, Math.cos(a) * d);
      q.setFromAxisAngle(UP, r.range(0, 6));
      if (isConifer && nConifers < FAR_TREES) {
        s.set(h * 0.3, h, h * 0.3);
        conifers.setMatrixAt(nConifers++, m.compose(p, q, s));
      } else if (nBroad < FAR_TREES) {
        s.set(h * 0.42, h * 0.5, h * 0.42);
        broad.setMatrixAt(nBroad++, m.compose(p, q, s));
      }
    }
  }
  conifers.count = nConifers;
  broad.count = nBroad;
  return { conifers, broad };
}

export class Horizon {
  private readonly hills = RINGS.map((_, ring) => ridge(ring));
  private readonly forest = farForest();

  constructor(scene: THREE.Scene) {
    scene.add(...this.hills);
    scene.add(this.forest.conifers, this.forest.broad);
  }

  /** Nearer hills keep their colour; farther ones fade toward the fog. */
  tint(m: MoodValues): void {
    this.hills.forEach((hill, i) => {
      (hill.material as THREE.MeshBasicMaterial).color
        .copy(m.hill)
        .lerp(m.fog, 0.15 + i * 0.22);
    });
    const treeColor = m.hill.clone().multiplyScalar(0.62).lerp(m.fog, 0.18);
    (this.forest.conifers.material as THREE.MeshBasicMaterial).color.copy(
      treeColor,
    );
    (this.forest.broad.material as THREE.MeshBasicMaterial).color.copy(
      treeColor,
    );
  }
}
