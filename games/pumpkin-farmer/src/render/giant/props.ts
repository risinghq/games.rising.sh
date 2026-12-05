import * as THREE from "three";
import { PI, C, part, mergeLocal, CYL, CYL8, BOX, ICO1 } from "../kit.js";
import { GIANT_X, GIANT_Z, SIGN_X, SIGN_Z } from "./constants.js";
import type { GiantContext, GiantFrame } from "./types.js";

const RADIO_NOTE_SECONDS = 1.6;

export interface CareProps {
  sync(frame: GiantFrame): void;
}

/** The props that show her care: the kelp bucket, a fish can, the radio, Grandpa's hat on the sign post and the soaker hose. */
export function createCareProps({
  root,
  kit,
  groundY,
}: GiantContext): CareProps {
  const bucket = new THREE.Group();
  bucket.position.set(GIANT_X + 2.0, groundY, GIANT_Z + 1.3);
  root.add(bucket);
  part(
    new THREE.CylinderGeometry(0.2, 0.16, 0.34, 10),
    C(0x9aa1a5),
    [0, 0.17, 0],
    [1, 1, 1],
    [0, 0, 0],
    bucket,
  );
  part(
    new THREE.CircleGeometry(0.18, 10).rotateX(-PI / 2),
    C(0x4f5a2c),
    [0, 0.33, 0],
    [1, 1, 1],
    [0, 0, 0],
    bucket,
  );

  const fishCan = part(
    new THREE.CylinderGeometry(0.12, 0.12, 0.22, 10),
    C(0x5d7fa0),
    [GIANT_X + 2.4, groundY + 0.11, GIANT_Z + 0.9],
    [1, 1, 1],
    [0, 0, 0],
    root,
  );

  const radioX = GIANT_X - 2.0;
  const radioZ = GIANT_Z + 1.6;
  const radio = new THREE.Group();
  radio.position.set(radioX, groundY, radioZ);
  radio.rotation.y = 0.7;
  root.add(radio);
  part(BOX, C(0x9b8774), [0, 0.15, 0], [0.5, 0.3, 0.4], [0, 0, 0], radio);
  part(BOX, C(0x5d6168), [0, 0.42, 0], [0.42, 0.24, 0.16], [0, 0, 0], radio);
  part(
    CYL,
    C(0xd8d2c4),
    [0.14, 0.62, 0],
    [0.01, 0.3, 0.01],
    [0, 0, 0.3],
    radio,
  );

  const hat = new THREE.Group();
  hat.position.set(SIGN_X, groundY + 1.62, SIGN_Z);
  root.add(hat);
  part(CYL8, C(0x8a6e4e), [0, 0, 0], [0.3, 0.03, 0.3], [0, 0, 0], hat);
  part(CYL8, C(0x8a6e4e), [0, 0.1, 0], [0.17, 0.18, 0.17], [0, 0, 0], hat);
  part(CYL8, C(0xb5543f), [0, 0.04, 0], [0.175, 0.04, 0.175], [0, 0, 0], hat);

  mergeLocal(bucket);
  mergeLocal(radio);
  mergeLocal(hat);

  const hose = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.04, 4, 32).rotateX(PI / 2),
    C(0x2f3a35),
  );
  hose.position.set(GIANT_X, groundY + 0.05, GIANT_Z);
  root.add(hose);

  let radioNoteIn = 0;

  return {
    sync({ plant, state, legend, deltaTime, elapsedTime }) {
      const planted = plant.transplantDay != null;
      const feed = plant.feed || "none";
      bucket.visible =
        !legend &&
        planted &&
        (feed === "kelp" || feed === "both" || (plant.kelpFree || 0) > 0);
      fishCan.visible = !legend && (feed === "fish" || feed === "both");
      radio.visible = !legend && !!plant.radio;
      hat.visible = !legend && !!plant.hat;
      hose.visible = !legend && !!state?.owned?.soaker && planted;
      if (radio.visible && (radioNoteIn -= deltaTime) <= 0) {
        radioNoteIn = RADIO_NOTE_SECONDS;
        kit.fx?.float?.(
          "♪",
          radioX + Math.sin(elapsedTime) * 0.2,
          1.0,
          radioZ,
          "",
        );
      }
    },
  };
}

/** The kelp pile on the beach while the wash-up lasts. */
export function createKelpPile(
  { root, heightAt, random }: GiantContext,
  at: { x: number; z: number },
) {
  const kelp = new THREE.Group();
  kelp.position.set(at.x, heightAt(at.x, at.z), at.z);
  root.add(kelp);
  for (let i = 0; i < 16; i++) {
    const strand = C(i % 3 ? 0x4f5a2c : 0x6b5a2c);
    part(
      ICO1,
      strand,
      [random.rr(-1.1, 1.1), 0.08, random.rr(-0.9, 0.9)],
      [random.rr(0.3, 0.55), 0.09, random.rr(0.14, 0.28)],
      [0, random.rand() * 3, 0],
      kelp,
    );
  }
  mergeLocal(kelp);
  kelp.visible = false;
  return {
    sync({ state }: GiantFrame) {
      kelp.visible = (state?.events?.active || []).some(
        (event) => event.id === "kelp",
      );
    },
  };
}
