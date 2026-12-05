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
  CYL,
  BOX,
  ICO1,
} from "../kit.js";
import { T } from "../../sim/tuning.js";
import { GIANT_X, GIANT_Z } from "./constants.js";
import type { GiantContext, GiantFrame } from "./types.js";

const SEEDLING_LEAVES = T.firsts.seedling.leaves;
const HOOP_RISE_SECONDS = 1.1;
const HOOP_BURIED_DEPTH = 1.3;
const PERK_SECONDS = 0.9;
const SULK_NOTE_SECONDS = 2.4;
/** Days after transplant the hoop house stays over a vine. */
const HOOP_STAYS_DAYS = 24;

const easeOut = (k: number) => 1 - (1 - k) ** 3;

export interface Seedling {
  /** The hoop house rises out of the ground over her. */
  riseHoop(): void;
  /** She roots: a little hop. */
  perkUp(): void;
  sync(frame: GiantFrame): void;
}

/**
 * Her first weeks: the heat mat and pot under a cloche, the seedling in its pot and then out in the corner,
 * the hoop house over her, and Moving Day: she droops while she sulks (a foggy move) and perks up the morning she roots.
 */
export function createSeedling({ root, kit, groundY }: GiantContext): Seedling {
  const hoop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 2.6, 14, 1, true, -PI / 2, PI).rotateX(
      -PI / 2,
    ),
    M(0xf4f1ea, {
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.4,
    }),
  );
  hoop.position.set(GIANT_X, groundY, GIANT_Z);
  hoop.renderOrder = 1;
  root.add(hoop);

  // The heat mat and pot, under a cloche.
  const pot = new THREE.Group();
  pot.position.set(GIANT_X, groundY, GIANT_Z);
  root.add(pot);
  part(
    BOX,
    M(0x8a3b2a, { emissive: 0xff6a2a, emissiveIntensity: 0.35 }),
    [0, 0.03, 0],
    [0.9, 0.05, 0.6],
    [0, 0, 0],
    pot,
  );
  part(
    new THREE.CylinderGeometry(0.2, 0.15, 0.26, 8),
    C(0xb7643e),
    [0, 0.18, 0],
    [1, 1, 1],
    [0, 0, 0],
    pot,
  );
  const cloche = part(
    new THREE.SphereGeometry(0.36, 12, 6, 0, PI * 2, 0, PI / 2),
    M(0xdfeeea, {
      transparent: true,
      opacity: 0.45,
      roughness: 0.2,
      depthWrite: false,
    }),
    [0, 0.06, 0],
    [1, 1.3, 1],
    [0, 0, 0],
    pot,
  );
  cloche.castShadow = false;
  cloche.userData.keep = true;
  mergeLocal(pot);

  // Two seed leaves, then a true leaf every T.firsts.seedling.leafDays. Drawn bigger than life so it reads on a phone.
  // One merged variant per leaf count, only one shown.
  const sprout = new THREE.Group();
  sprout.position.set(GIANT_X, groundY, GIANT_Z);
  root.add(sprout);
  const stemMaterial = C(0x6f7f4a);
  const seedLeafMaterial = C(0x9cbf74);
  const trueLeafMaterial = C(0x6f9a52);
  const variants = Array.from(
    { length: SEEDLING_LEAVES + 1 },
    (_, trueLeaves) => {
      const variant = new THREE.Group();
      const stemHeight = 0.3 + 0.045 * trueLeaves;
      part(
        CYL,
        stemMaterial,
        [0, stemHeight / 2, 0],
        [0.035, stemHeight, 0.035],
        [0, 0, 0],
        variant,
      );
      for (const side of [-1, 1])
        part(
          ICO1,
          seedLeafMaterial,
          [side * 0.13, 0.31, 0],
          [0.13, 0.03, 0.08],
          [0, 0, side * 0.35],
          variant,
        );
      for (let leaf = 1; leaf <= trueLeaves; leaf++) {
        const angle = leaf * 2.4;
        const y = 0.3 + 0.045 * leaf;
        const reach = 0.1 + 0.012 * (trueLeaves - leaf);
        const size = 0.1 + 0.012 * (trueLeaves - leaf);
        part(
          ICO1,
          trueLeafMaterial,
          [Math.cos(angle) * reach, y, Math.sin(angle) * reach],
          [size, 0.025, size * 0.8],
          [0, -angle, 0.25],
          variant,
        );
      }
      mergeLocal(variant);
      variant.visible = false;
      sprout.add(variant);
      return variant;
    },
  );

  let hoopProgress = 1;
  let perkProgress = 1;
  let droop = 0;
  let sulkNoteIn = 0;

  return {
    riseHoop() {
      hoopProgress = 0;
    },
    perkUp() {
      perkProgress = 0;
    },
    sync({ plant, legend, stage, day, deltaTime, elapsedTime }) {
      pot.visible = stage === "started" || stage === "sprout";
      cloche.visible = stage === "started";
      hoop.visible =
        stage === "seedling" ||
        (stage === "vine" &&
          plant.transplantDay != null &&
          day - plant.transplantDay < HOOP_STAYS_DAYS);

      // Moving Day: a sulk you can see from the sky, with a grey note drifting up out of the hoop house now and then.
      const sulking =
        !legend &&
        stage === "seedling" &&
        plant.rootedDay != null &&
        day < plant.rootedDay &&
        plant.rootedDay - (plant.transplantDay ?? day) > 1;
      droop = lerp(droop, sulking ? 1 : 0, damp(deltaTime, 2));
      if (sulking && (sulkNoteIn -= deltaTime) <= 0) {
        sulkNoteIn = SULK_NOTE_SECONDS;
        kit.fx?.float?.(
          "sulk…",
          GIANT_X + Math.sin(elapsedTime) * 0.2,
          groundY + 1.4,
          GIANT_Z,
          "",
        );
      }
      if (hoopProgress < 1)
        hoopProgress = Math.min(
          1,
          hoopProgress + deltaTime / HOOP_RISE_SECONDS,
        );
      hoop.position.y =
        groundY - HOOP_BURIED_DEPTH * (1 - easeOut(hoopProgress));
      const perk = perkProgress < 1 ? Math.sin(perkProgress * PI) * 0.12 : 0;
      perkProgress = Math.min(1, perkProgress + deltaTime / PERK_SECONDS);

      // A sulk is a lean and a slump; its colour belongs to the seedling's own leaves. A perk is a little hop.
      sprout.rotation.z =
        0.45 * droop + Math.sin(elapsedTime * 1.3) * 0.03 * droop;
      sprout.rotation.x = -0.2 * droop;

      // Up in her pot, the cloche off so you can see her, then out in the corner under the hoop house.
      const up = stage === "sprout" || stage === "seedling";
      sprout.visible = up;
      if (!up) return;
      const leaves = clamp(
        Math.floor((day - (plant.germDay ?? day)) / T.firsts.seedling.leafDays),
        0,
        SEEDLING_LEAVES,
      );
      variants.forEach((variant, i) => {
        variant.visible = i === leaves;
      });
      sprout.position.y = groundY + (stage === "sprout" ? 0.3 : 0.02);
      sprout.scale.setScalar(
        (stage === "sprout" ? 1.6 : 2) * (1 + perk) * (1 - 0.12 * droop),
      );
    },
  };
}
