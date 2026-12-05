import * as THREE from "three";
import {
  PI,
  lerp,
  rng,
  M,
  billboards,
  glowTex,
  dotTex,
  pool,
  dummy,
} from "../kit.js";
import { makeFolk } from "../folk/index.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { FxEvent } from "../types.js";
import type { WeighoffCtx, Part } from "./context.js";
import { GX, GZ, LIFT } from "./constants.js";

const MAX_EYES = 16;
const PRINT_COUNT = 34;
const FLASH_SECONDS = 0.5;
const SCAMPER_SECONDS = 0.9;
const SCAMPER_SPEED = 4;
const EYE_COLOR = 0xd8ff8a;
const GLINT_AT = { x: -11.9, z: 11.2 };

interface Eyes {
  x: number;
  y: number;
  z: number;
  t: number;
}

/** The Night Watch: glowing eyes in the dark, the camera flash that catches a pair, the kit that scampers off, and the footprints left behind. */
export function createNight({ root, K }: WeighoffCtx) {
  const eyes = billboards(MAX_EYES, {
    map: dotTex(),
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  eyes.mesh.visible = false;
  root.add(eyes.mesh);
  const flash = billboards(2, {
    map: glowTex(),
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  flash.mesh.visible = false;
  root.add(flash.mesh);
  const eyeOn = new Map<number, Eyes>();
  let flashT = 9,
    flashAt: Eyes | null = null,
    glint = -1;
  const kit = makeFolk("raccoon", { kid: true });
  kit.root.visible = false;
  root.add(kit.root);
  const scamper = { t: 9, x: 0, z: 0, dx: 0, dz: 0 };

  const prints = pool(
    new THREE.CircleGeometry(0.07, 6).rotateX(-PI / 2),
    M(0x4a3a2c),
    PRINT_COUNT,
    false,
    root,
  );
  const printsAt = trail();
  let printsShown = false;

  /** Footprints from the cornfield to the giant, then to the lift spot. */
  function trail() {
    const pr = rng(7800),
      out: [number, number, number][] = [];
    let x = -11.4,
      z = 11.6;
    for (let i = 0; i < PRINT_COUNT; i++) {
      const toGiant = i < PRINT_COUNT / 2;
      const tx = toGiant ? GX + 1.6 : LIFT.x + 1.6,
        tz = toGiant ? GZ + 1.0 : LIFT.z - 0.6;
      x = lerp(x, tx, 0.14) + pr.rr(-0.2, 0.2);
      z = lerp(z, tz, 0.14) + (i % 2 ? 0.12 : -0.12);
      out.push([x, z, pr.rand() * PI]);
    }
    return out;
  }

  function showEyes(night: boolean, dt: number) {
    eyes.mesh.visible = night && eyeOn.size > 0;
    let i = 0;
    for (const e of eyeOn.values()) {
      e.t += dt;
      const blink = Math.sin(e.t * 9) > 0.92 ? 0.1 : 1,
        a = Math.min(1, e.t * 6) * blink;
      for (const sx of [-1, 1])
        eyes.set(
          i++,
          e.x + sx * 0.09,
          e.y,
          e.z + sx * 0.09,
          0.16,
          0.16,
          a,
          EYE_COLOR,
        );
    }
    for (; i < MAX_EYES; i++) eyes.hide(i);
    eyes.commit();
  }

  function showFlash(night: boolean, dt: number) {
    flashT += dt;
    flash.mesh.visible = night && flashT < FLASH_SECONDS && !!flashAt;
    if (!flash.mesh.visible || !flashAt) return;
    const k = flashT / FLASH_SECONDS;
    flash.set(
      0,
      flashAt.x,
      flashAt.y + 0.3,
      flashAt.z,
      3 + 4 * k,
      3 + 4 * k,
      1 - k,
      0xfffbe8,
    );
    flash.commit();
  }

  function runKit(night: boolean, dt: number) {
    scamper.t += dt;
    kit.root.visible = night && scamper.t < SCAMPER_SECONDS;
    if (!kit.root.visible) return;
    kit.root.position.set(
      scamper.x + scamper.dx * scamper.t * SCAMPER_SPEED,
      0,
      scamper.z + scamper.dz * scamper.t * SCAMPER_SPEED,
    );
    kit.root.rotation.y = Math.atan2(scamper.dx, scamper.dz);
    kit.animate(dt, SCAMPER_SPEED * Math.hypot(scamper.dx, scamper.dz));
  }

  /** Year 1: a glint of a mask in the corn, then giggles (the UI plays them). */
  function showGlint(dt: number) {
    if (glint < 0) return;
    glint += dt;
    if (glint > 1.4 && glint - dt <= 1.4)
      K.fx.sparkle(GLINT_AT.x, 0.7, GLINT_AT.z, 5);
    if (glint > 1.4 && glint < 2.1) {
      eyes.mesh.visible = true;
      eyes.set(0, -11.95, 0.55, 11.15, 0.12, 0.12, 1, EYE_COLOR);
      eyes.set(1, -11.78, 0.55, 11.3, 0.12, 0.12, 1, EYE_COLOR);
      eyes.commit();
    }
    if (glint > 3) glint = -1;
  }

  return {
    sync(k: WeighoffStep["k"], dt: number) {
      const night = k === "eve" || k === "watch";
      showEyes(night, dt);
      showFlash(night, dt);
      runKit(night, dt);
      showGlint(dt);
    },
    /** The morning after the giggles (year 1) or a Night Watch: the raccoons' footprints. */
    syncPrints(show: boolean) {
      if (show !== printsShown) {
        printsShown = show;
        printsAt.forEach(([x, z, a], i) => {
          dummy.position.set(x, 0.03, z);
          dummy.rotation.set(0, a, 0);
          dummy.scale.set(1, 1, 1.4);
          dummy.updateMatrix();
          prints.setMatrixAt(i, dummy.matrix);
        });
        prints.instanceMatrix.needsUpdate = true;
      }
      prints.visible = show;
    },
    onEyes(ev: Extract<FxEvent, { type: "weighoff/eyes" }>) {
      if (ev.on) {
        eyeOn.set(ev.k, { x: ev.x, y: ev.y, z: ev.z, t: 0 });
        return;
      }
      const e = eyeOn.get(ev.k);
      eyeOn.delete(ev.k);
      if (!e || !ev.caught) return;
      flashT = 0;
      flashAt = e;
      const dx = e.x - GX,
        dz = e.z - GZ,
        len = Math.hypot(dx, dz) || 1;
      Object.assign(scamper, {
        t: 0,
        x: e.x,
        z: e.z,
        dx: dx / len,
        dz: dz / len,
      });
    },
    clearEyes() {
      eyeOn.clear();
    },
    startGlint() {
      glint = 0;
    },
    hide() {
      prints.visible = false;
      eyes.mesh.visible = flash.mesh.visible = kit.root.visible = false;
    },
  } satisfies Part;
}
