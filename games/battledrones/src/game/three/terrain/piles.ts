import * as THREE from "three";
import { ECONOMY } from "../../../sim/balance";
import { Terrain, type World } from "../../../sim/types";
import { modelMat } from "../materials";
import type { Heightfield } from "./heights";
import { crystalGeos, hash, scrapGeos } from "./props";

interface Pile {
  tile: number;
  mesh: THREE.InstancedMesh;
  slot: number;
  matrix: THREE.Matrix4;
  base: number;
  crystal: boolean;
  lastRatio: number;
  x: number;
  y: number;
  h: number;
  rot: number;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** The scrap heaps and crystal clusters on the map, shrinking as they're mined. */
export class Piles {
  private piles: Pile[] = [];

  constructor(
    private world: World,
    field: Heightfield,
    group: THREE.Group,
  ) {
    const w = world;
    const scrap = scrapGeos();
    const crystal = crystalGeos();
    const groups = new Map<THREE.BufferGeometry, number[]>();
    for (let i = 0; i < w.terrain.length; i++) {
      const t = w.terrain[i];
      if (t !== Terrain.Scrap && t !== Terrain.Crystal) continue;
      const set = t === Terrain.Crystal ? crystal : scrap;
      const geo = set[Math.floor(hash(i, 5) * set.length)]!;
      const list = groups.get(geo) ?? [];
      list.push(i);
      groups.set(geo, list);
    }
    for (const [geo, tiles] of groups) {
      const mesh = new THREE.InstancedMesh(
        geo,
        modelMat("normal"),
        tiles.length,
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      tiles.forEach((i, slot) => {
        const tx = i % w.width;
        const ty = Math.floor(i / w.width);
        const x = tx + 0.5 + (hash(i, 1) - 0.5) * 0.25;
        const y = ty + 0.5 + (hash(i, 2) - 0.5) * 0.25;
        const p: Pile = {
          tile: i,
          mesh,
          slot,
          matrix: new THREE.Matrix4(),
          base: 0.95 + hash(i, 4) * 0.25,
          crystal: w.terrain[i] === Terrain.Crystal,
          lastRatio: -1,
          x,
          y,
          h: field.heightAt(x, y),
          rot: hash(i, 6) * Math.PI * 2,
        };
        this.piles.push(p);
        this.setRatio(p, 1);
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }

  /** Resize the piles whose stock has changed since they were last drawn. */
  update(): void {
    for (const p of this.piles) {
      const full = p.crystal ? ECONOMY.crystalPerTile : ECONOMY.scrapPerTile;
      const ratio = this.world.scrap[p.tile]! / full;
      if (
        Math.abs(ratio - p.lastRatio) > 0.02 ||
        (ratio === 0 && p.lastRatio !== 0)
      ) {
        p.lastRatio = ratio;
        this.setRatio(p, ratio);
      }
    }
  }

  private setRatio(p: Pile, ratio: number): void {
    const s = ratio > 0 ? p.base * (0.45 + 0.55 * Math.sqrt(ratio)) : 0.0001;
    p.matrix.compose(
      _pos.set(p.x, p.h - (ratio > 0 ? 0 : 1), p.y),
      _quat.setFromAxisAngle(UP, p.rot),
      _scale.set(s, s * (0.6 + 0.4 * Math.sqrt(Math.max(0, ratio))), s),
    );
    p.mesh.setMatrixAt(p.slot, p.matrix);
    p.mesh.instanceMatrix.needsUpdate = true;
  }
}
