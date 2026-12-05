import * as THREE from "three";
import {
  PI,
  clamp,
  lerp,
  damp,
  M,
  C,
  PM,
  part,
  mergeLocal,
  ICO1,
} from "../kit.js";
import { own } from "../../sim/util.js";
import { GIANT_X, GIANT_Z } from "./constants.js";
import { createCrack, createSkinMarks, createStripes } from "./skin.js";
import type { GiantScarsBy } from "../../sim/state.js";
import type { FruitState, GiantFrame, GiantContext } from "./types.js";

/** Skin colour by the sim's colour id: orange, salmon, tan, white. */
const SKIN_COLORS: Record<string, number> = {
  O: 0xe39a52,
  S: 0xe8a77a,
  T: 0xd8b07c,
  W: 0xebe4d2,
};
const UNRIPE_GREEN = new THREE.Color(0x7d9550);
/** [width and depth, height] multipliers by the sim's shape id. */
const SHAPE_SCALE: Record<string, [number, number]> = {
  tall: [0.9, 1.2],
  round: [1, 1],
  flat: [1.1, 0.78],
};
const RIPENING_DAYS = 22;
const STRIPES_SHOW_AFTER_DAYS = 20;
const MAX_SCARS = 8;
const MAX_SCALD = 3;

/** Her scale from her weight. Square root, not the physical cube root, so she visibly grows day to day. 1,400 lb is the prototype's BIG EARL. */
const fruitSizeFromWeight = (pounds: number) =>
  clamp(2.4 * Math.sqrt(Math.max(pounds, 3) / 1400), 0.12, 3.1);

export interface FruitView {
  /** Where the fruit sits and how it is turned. */
  pivot: THREE.Group;
  /** Squashes when tapped. */
  wobble: THREE.Group;
  /** Eased to her size. The tape and the decals hang on it. */
  body: THREE.Group;
  sync(plant: FruitState, visible: boolean, frame: GiantFrame): void;
  /** Shake for this many seconds (a creak or a split). */
  shudder(seconds: number): void;
  /** An overnight swell. */
  swell(): void;
}

function scarCount(plant: FruitState): number {
  const by: Partial<GiantScarsBy> = plant.scarsBy || {};
  const crackScars =
    (by.crack || 0) + (plant.split === "crack" && !by.crack ? 2 : 0);
  const legacyScars = plant.scarsBy ? 0 : (plant.scars ?? 0) | 0;
  return clamp(
    crackScars + (by.heist || 0) + (by.scuff || 0) + legacyScars,
    0,
    MAX_SCARS,
  );
}

/** One fruit: the shell, its stem, and every decal a plant can earn. Seeded random order matters; see index.ts. */
export function createFruit(
  {
    root,
    heightAt,
    random,
  }: Pick<GiantContext, "root" | "heightAt" | "random">,
  shellGeometry: THREE.BufferGeometry,
  x: number,
  z: number,
): FruitView {
  const pivot = new THREE.Group();
  pivot.position.set(x, heightAt(x, z), z);
  pivot.rotation.set(0, 0.4, 0.04);
  root.add(pivot);
  const wobble = new THREE.Group();
  pivot.add(wobble);
  const body = new THREE.Group();
  wobble.add(body);

  const skin = PM(SKIN_COLORS.O ?? 0xe39a52, { roughness: 0.7 });
  part(shellGeometry, skin, [0, 0, 0], [1, 1, 0.917], [0, 0, 0], body);
  const stemGeometry = new THREE.CylinderGeometry(0.16, 0.26, 0.5, 6);
  part(
    stemGeometry,
    C(0x6e6a3e),
    [0.04, shellGeometry.userData.top + 0.04, -0.02],
    [0.42, 0.42, 0.42],
    [0.35, 0, -0.2],
    body,
  );

  const stripes = createStripes(body);
  const scars = createSkinMarks(body, random, 0x5b3d26, MAX_SCARS, 0.1, 0.022);
  const scald = createSkinMarks(body, random, 0xf2e3bf, MAX_SCALD, 0.2, 0.05);
  const crack = createCrack(body, shellGeometry, random);
  const gash = part(
    ICO1,
    M(0x3a2414),
    [0.2, 0.55, 0.85],
    [0.38, 0.24, 0.2],
    [0.2, 0, 0.5],
    body,
  );
  const mustache = part(
    new THREE.TorusGeometry(0.16, 0.05, 4, 10, PI),
    M(0x1d1a18),
    [0, 0.7, 0.99],
    [1.6, 1, 1],
    [0, 0, PI],
    body,
  );
  const twin = part(
    shellGeometry,
    skin,
    [0.95, 0, -0.1],
    [0.78, 0.78, 0.72],
    [0, 1.1, 0],
    body,
  );
  gash.visible = mustache.visible = twin.visible = false;

  let size: number | null = null;
  let swellLeft = 0;
  let shudderLeft = 0;
  const color = new THREE.Color(SKIN_COLORS.O);

  return {
    pivot,
    wobble,
    body,
    shudder(seconds) {
      shudderLeft = seconds;
    },
    swell() {
      swellLeft = 1;
    },
    sync(plant, visible, { deltaTime, elapsedTime, clock }) {
      pivot.visible = visible;
      if (!visible) {
        size = null;
        return;
      }
      const blowout = plant.split === "blowout";
      const todaysGain = blowout
        ? 0
        : (plant.gain || 0) * (clock?.dayFrac ?? 0);
      const wantSize = fruitSizeFromWeight(
        (plant.wc || plant.est || 0) + todaysGain,
      );
      size =
        size == null ? wantSize : lerp(size, wantSize, damp(deltaTime, 2.2));

      const [widthScale, heightScale] = own(SHAPE_SCALE, plant.shape ?? "") ?? [
        1, 1,
      ];
      const swell = 1 + 0.035 * Math.sin(Math.min(1, swellLeft) * PI);
      swellLeft = Math.max(0, swellLeft - deltaTime * 1.4);
      body.scale.set(
        size * widthScale * swell,
        size * heightScale * (blowout ? 0.84 : 1) * swell,
        size * widthScale * swell,
      );

      // Young fruit is green and ripens into her colour over three weeks.
      const age = plant.setDay != null && clock ? clock.day - plant.setDay : 60;
      color
        .setHex(
          own(SKIN_COLORS, plant.color ?? "") ?? SKIN_COLORS.O ?? 0xe39a52,
        )
        .lerp(UNRIPE_GREEN, clamp(1 - age / RIPENING_DAYS, 0, 1) * 0.85);
      if (blowout) color.multiplyScalar(0.82);
      skin.color.copy(color);

      stripes.visible = !!plant.stripe && age > STRIPES_SHOW_AFTER_DAYS;
      scars.count = scarCount(plant);
      scald.count = clamp(plant.scarsBy?.sunscald || 0, 0, MAX_SCALD);
      gash.visible = blowout;
      mustache.visible = !!plant.mustache;
      twin.visible = !!plant.twins;

      // Creaking (or a soft spot) glows and throbs. A crack that has split stays dark. Treated, it is stitched shut.
      crack.crack.visible =
        !!(plant.creaking || plant.softSpot) || plant.split === "crack";
      crack.material.emissiveIntensity = plant.creaking
        ? 0.9 + 0.8 * Math.sin(elapsedTime * 6)
        : 0;
      crack.stitches.visible =
        plant.split === "crack" && !!plant.treated && !plant.creaking;

      pivot.rotation.y = 0.4 + (plant.rotated ? PI / 2 : 0);
      const shake =
        shudderLeft > 0 ? Math.sin(shudderLeft * 55) * 0.025 * shudderLeft : 0;
      pivot.rotation.z =
        0.04 +
        shake +
        (plant.creaking ? Math.sin(elapsedTime * 23) * 0.003 : 0);
      shudderLeft = Math.max(0, shudderLeft - deltaTime);
    },
  };
}

/** Three little fruits on the vine before the cull, which keeps one of them. */
export function createFruitTrio(
  { root, random }: Pick<GiantContext, "root" | "random">,
  shellGeometry: THREE.BufferGeometry,
): THREE.Group {
  const trio = new THREE.Group();
  root.add(trio);
  const material = PM(0x8fa55c, { roughness: 0.6 });
  const offsets: [number, number, number][] = [
    [0, 0, 0.28],
    [1.1, -1.9, 0.22],
    [-1.2, -1.6, 0.24],
  ];
  for (const [dx, dz, scale] of offsets)
    part(
      shellGeometry,
      material,
      [GIANT_X + dx, 0, GIANT_Z + dz],
      [scale, scale, scale],
      [0, random.rand() * 3, 0],
      trio,
    );
  mergeLocal(trio);
  return trio;
}
