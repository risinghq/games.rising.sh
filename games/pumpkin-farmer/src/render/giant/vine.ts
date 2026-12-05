import * as THREE from "three";
import {
  PI,
  clamp,
  lerp,
  damp,
  M,
  C,
  part,
  mergeLocal,
  pool,
  hideAt,
  dummy,
  CYL,
} from "../kit.js";
import { GIANT_X, GIANT_Z } from "./constants.js";
import type { GiantContext, GiantFrame } from "./types.js";

const LEAF_COUNT = 26;
const THIRSTY_BELOW = 0.3;
const DRY_SOIL = new THREE.Color(0xc2ab84);
const WET_SOIL = new THREE.Color(0x5e4a35);
const DROOPING_LEAF = new THREE.Color(0xa6a46a);
const LEAF_COLORS = [0x7d9a6a, 0x6b8a5c, 0x8fa877, 0x78935f, 0x9aae7c];

/** Vine segments as [x0, z0, x1, z1]: the runner to the corner's centre, then a fork of three branches. */
const VINE_SEGMENTS: [number, number, number, number][] = [
  [GIANT_X, GIANT_Z - 1.6, GIANT_X - 0.4, GIANT_Z - 4.2],
  [GIANT_X - 0.4, GIANT_Z - 4.2, GIANT_X - 2.6, GIANT_Z - 4.4],
  [GIANT_X - 0.4, GIANT_Z - 4.2, GIANT_X + 2.4, GIANT_Z - 4.0],
  [GIANT_X, GIANT_Z, GIANT_X, GIANT_Z - 1.6],
];

export interface Vine {
  /** Where the first female flower opens; the dawn bees circle it. */
  blossomPosition: THREE.Vector3;
  sync(frame: GiantFrame): void;
}

/** The soil ring, the vine with its leaves, and the first female flower. */
export function createVine(
  { root, groundY, random }: GiantContext,
  trio: THREE.Group,
): Vine {
  // Soil: a dark ring when wet, pale and cracked when thirsty.
  const soilMaterial = M(0x8a6e4e, {
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 24).rotateX(-PI / 2),
    soilMaterial,
  );
  soil.position.set(GIANT_X, groundY + 0.025, GIANT_Z);
  soil.receiveShadow = true;
  root.add(soil);
  const soilColor = new THREE.Color();

  const vines = new THREE.Group();
  root.add(vines);
  const vineMaterial = C(0x6f7f4a);
  for (const [x0, z0, x1, z1] of VINE_SEGMENTS) {
    part(
      CYL,
      vineMaterial,
      [(x0 + x1) / 2, groundY + 0.08, (z0 + z1) / 2],
      [0.07, Math.hypot(x1 - x0, z1 - z0), 0.07],
      [PI / 2, 0, -Math.atan2(x1 - x0, z1 - z0)],
      vines,
    );
  }
  mergeLocal(vines);

  const leafGeometry = new THREE.CircleGeometry(1, 6);
  const leafPositions = leafGeometry.attributes.position;
  if (leafPositions) {
    for (let i = 1; i < leafPositions.count; i++) {
      const factor = i % 2 ? 1 : 0.72;
      leafPositions.setXY(
        i,
        leafPositions.getX(i) * factor,
        leafPositions.getY(i) * factor,
      );
    }
  }
  leafGeometry.rotateX(-PI / 2);
  leafGeometry.translate(0, 0, 0.5);
  const leaves = pool(
    leafGeometry,
    M(0xffffff, { side: THREE.DoubleSide }),
    LEAF_COUNT,
    true,
    root,
  );

  // Each leaf has two homes: along the vine while she is young, and on a ring around her once she fruits.
  const leafData = Array.from({ length: LEAF_COUNT }, (_, i) => {
    const angle = (i / LEAF_COUNT) * PI * 2;
    const ringRadius = random.rr(2.2, 3.4);
    const [x0, z0, x1, z1] = VINE_SEGMENTS[i % VINE_SEGMENTS.length] ?? [
      0, 0, 0, 0,
    ];
    const along = random.rr(0.1, 1);
    const offset = random.rr(0.2, 0.55) * (i % 2 ? 1 : -1);
    const length = Math.hypot(x1 - x0, z1 - z0);
    const normalX = -(z1 - z0) / length;
    const normalZ = (x1 - x0) / length;
    return {
      ringX: GIANT_X + Math.cos(angle) * ringRadius,
      ringZ: GIANT_Z + Math.sin(angle) * ringRadius,
      vineX: lerp(x0, x1, along) + normalX * offset,
      vineZ: lerp(z0, z1, along) + normalZ * offset,
      scale: random.rr(0.6, 0.85),
      height: random.rr(0.2, 0.55),
      tiltX: random.rr(-0.5, 0.2),
      turnY: random.rand() * PI * 2,
      tiltZ: random.rr(-0.3, 0.3),
      color: new THREE.Color(random.pick(LEAF_COLORS)),
      order: random.rand(),
    };
  });
  const leafColor = new THREE.Color();
  let lastLeafKey = "";

  const blossom = part(
    new THREE.ConeGeometry(0.22, 0.36, 6).rotateX(PI),
    M(0xf2c14e, { emissive: 0x5a3a00, emissiveIntensity: 0.3 }),
    [GIANT_X + 0.4, groundY + 0.5, GIANT_Z - 1.2],
    [1, 1, 1],
    [0, 0, 0],
    root,
  );

  /** Rewrites the leaf instances. Runs only when the quantised leaf amount or droop changes. */
  function placeLeaves(leafAmount: number, droop: number) {
    for (const [i, leaf] of leafData.entries()) {
      if (leaf.order > leafAmount + 0.15 || leafAmount === 0) {
        hideAt(leaves, i);
        continue;
      }
      const growth = clamp((leafAmount - leaf.order + 0.15) * 3, 0.3, 1);
      const onRing = leafAmount >= 1;
      dummy.position.set(
        onRing ? leaf.ringX : leaf.vineX,
        groundY + leaf.height * (onRing ? 1 : 0.7) * (1 - droop * 0.5),
        onRing ? leaf.ringZ : leaf.vineZ,
      );
      dummy.rotation.set(leaf.tiltX + droop * 0.9, leaf.turnY, leaf.tiltZ);
      dummy.scale.setScalar(leaf.scale * growth * (onRing ? 1 : 0.8));
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      leaves.setColorAt(
        i,
        leafColor.copy(leaf.color).lerp(DROOPING_LEAF, droop * 0.7),
      );
    }
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  return {
    blossomPosition: blossom.position,
    sync({ plant, legend, stage, day, fruiting, deltaTime }) {
      const hasVine = fruiting || stage === "vine" || stage === "flower";
      vines.visible = hasVine;
      blossom.visible = stage === "flower";
      trio.visible = stage === "set";

      // A few leaves on a young vine, the full ring once she is fruiting. They droop when she is thirsty.
      const youngGrowth =
        plant.transplantDay != null && !legend
          ? clamp((day - plant.transplantDay - 6) / 40, 0.2, 1)
          : 1;
      const leafAmount = !hasVine
        ? 0
        : fruiting
          ? 1
          : Math.min(0.85, youngGrowth);
      const moisture = plant.m ?? 0.6;
      const droop =
        hasVine && moisture < THIRSTY_BELOW
          ? clamp((THIRSTY_BELOW - moisture) / 0.15, 0, 1)
          : 0;
      const leafKey = `${leafAmount.toFixed(2)}|${droop.toFixed(2)}`;
      if (leafKey !== lastLeafKey) {
        lastLeafKey = leafKey;
        placeLeaves(leafAmount, droop);
      }

      // The soil darkens with water, the thing the Water setting changes, visible from the sky.
      soil.visible = plant.transplantDay != null && !legend;
      soilColor
        .copy(DRY_SOIL)
        .lerp(WET_SOIL, clamp((moisture - 0.15) / 0.7, 0, 1));
      soilMaterial.color.lerp(soilColor, damp(deltaTime, 3));
    },
  };
}
