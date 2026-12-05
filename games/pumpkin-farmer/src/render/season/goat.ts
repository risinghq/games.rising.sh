// Pamela the goat and the runaway pumpkin.
import * as THREE from "three";
import { lerp, damp, glide, Glider, PG, PM } from "../kit.js";
import { makeQuad } from "../folk/index.js";
import type { Season } from "../../sim/state.js";
import type { Kit } from "../types.js";
import { turn } from "./constants.js";

export function createGoat(K: Kit) {
  const { scene, world } = K;
  const goat = makeQuad("pamela");
  goat.root.visible = false;
  scene.add(goat.root);
  const G: { x: number; z: number; on: boolean; eat: number; v: number } = {
    x: 7.5,
    z: 0,
    on: false,
    eat: 0,
    v: 0,
  };
  const runMat = PM(0xe0843a);
  const runaway = new THREE.Mesh(PG, runMat),
    RG = new Glider();
  runaway.scale.setScalar(0.3);
  runaway.visible = false;
  runaway.castShadow = true;
  scene.add(runaway);

  // Pamela ambles in from the beach and between rows (~1.5-2 u/s), and trots off when you shoo her (up to 4 u/s).
  function drawGoat(se: Season, dt: number, gdt: number) {
    const g = se.goat;
    if (!g && !G.on) {
      goat.root.visible = false;
      G.v = 0;
      return;
    }
    if (g && !G.on) {
      G.on = true;
      G.x = 8;
      G.z = g.z;
      goat.root.visible = true;
    }
    const tx = g ? g.x : 9,
      tz = g ? g.z : G.z;
    const dx = tx - G.x,
      dz = tz - G.z,
      d = Math.hypot(dx, dz),
      sp = Math.min(d, Math.min(4, 1.1 + d * 1.2) * gdt);
    if (d > 0.02) {
      G.x += (dx / d) * sp;
      G.z += (dz / d) * sp;
      goat.root.rotation.y = turn(
        goat.root.rotation.y,
        Math.atan2(dx, dz),
        damp(dt, 8),
      );
    }
    G.v = lerp(G.v || 0, dt > 0 ? sp / dt : 0, damp(dt, 14));
    goat.root.position.set(G.x, 0, G.z);
    goat.animate(dt, G.v, { sniff: d < 0.05, happy: true });
    if (!g && d < 0.2) {
      G.on = false;
      goat.root.visible = false;
    }
  }

  // The runaway pumpkin rolls toward the beach (~2 u/s), turning as far as it rolls.
  function drawRunaway(se: Season, key: number, acc: number) {
    if (!se.runaway) {
      runaway.visible = false;
      return;
    }
    if (!runaway.visible) {
      RG.key = undefined;
      runaway.position.x = se.runaway.x;
    }
    runaway.visible = true;
    const x0 = runaway.position.x;
    glide(RG, se.runaway.x, -3.9, key, acc);
    runaway.position.set(RG.x, 0.22 + world.heightAt(RG.x, -3.9), -3.9);
    runaway.rotation.z -= (RG.x - x0) / 0.3;
  }

  return {
    G,
    runaway,
    draw(se: Season, dt: number, gdt: number, key: number, acc: number) {
      drawGoat(se, dt, gdt);
      drawRunaway(se, key, acc);
    },
    hide() {
      goat.root.visible = false;
      G.on = false;
      runaway.visible = false;
    },
    trick(name: string) {
      goat.trick(name);
    },
    dispose() {
      goat.dispose();
      scene.remove(runaway);
      runMat.dispose();
    },
  };
}

export type GoatView = ReturnType<typeof createGoat>;
