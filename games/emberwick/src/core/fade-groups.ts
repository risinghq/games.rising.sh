// fallow-ignore-file unused-class-member
// ============================================================================
//  Fade groups: every building is split into groups (walls per side & floor,
//  interior partitions, slabs, furniture, roof). The cutaway system animates
//  their opacity; hidden groups still render into the shadow map.
// ============================================================================
import * as THREE from "three";
import type { CoreWorldMaterial } from "./materials/world-material.js";
import { worldMat } from "./materials/world-material.js";
import { Batch } from "./geometry/batches.js";
import type { Building } from "./geometry/building-state.js";

type CoreFadeKind =
  | "static"
  | "base"
  | "roof"
  | "furn"
  | "slab"
  | "wall"
  | "iwall";
interface CoreFadePlane {
  px: number;
  pz: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  hl: number;
}
export interface CoreFadeGroupOpts {
  name?: string;
  kind?: CoreFadeKind;
  floor?: number;
  building?: Building | null;
  plane?: CoreFadePlane | null;
  ghost?: number;
  side?: number;
}
export const fadeGroups: FadeGroup[] = [];
export class FadeGroup {
  declare name: string;
  declare kind: CoreFadeKind;
  declare floor: number;
  declare building: Building | null;
  declare plane: CoreFadePlane | null;
  declare ghost: number;
  declare side?: number;
  declare batch: Batch | null;
  declare glassBatch: Batch | null;
  declare fade: number;
  declare target: number;
  declare shown: number;
  declare mat: CoreWorldMaterial;
  declare glassMat: CoreWorldMaterial | null;
  declare meshes: THREE.Mesh[];
  declare extra: THREE.Object3D[];
  constructor(o: CoreFadeGroupOpts) {
    Object.assign(
      this,
      {
        name: "",
        kind: "static",
        floor: 0,
        building: null,
        plane: null,
        ghost: 0.14,
      },
      o,
    );
    this.batch = new Batch();
    this.glassBatch = null;
    this.fade = 1;
    this.target = 1;
    this.shown = 1;
    this.mat = worldMat();
    this.glassMat = null;
    this.meshes = [];
    this.extra = []; // animated meshes (doors) sharing this group's materials
    fadeGroups.push(this);
  }
  glass(): Batch {
    if (!this.glassBatch) {
      this.glassBatch = new Batch();
      this.glassMat = worldMat({
        transparent: true,
        opacity: 0.5,
        rough: 0.12,
        depthWrite: false,
      });
    }
    return this.glassBatch;
  }
  build(scene: THREE.Object3D): void {
    if (this.batch?.count) {
      const m = new THREE.Mesh(this.batch.toGeometry(), this.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      scene.add(m);
      this.meshes.push(m);
    }
    if (this.glassBatch && this.glassBatch.count && this.glassMat) {
      const m = new THREE.Mesh(this.glassBatch.toGeometry(), this.glassMat);
      m.castShadow = false;
      m.receiveShadow = true;
      m.renderOrder = 3;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      scene.add(m);
      this.meshes.push(m);
    }
    this.batch = null;
    this.glassBatch = null;
  }
  apply(): void {
    const f = this.fade;
    for (const m of [this.mat, this.glassMat]) {
      if (!m) continue;
      const tr = f < 0.995 || m.userData.baseTransparent;
      if (tr !== m.transparent) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
      m.opacity = m.userData.baseOpacity * f;
      m.depthWrite = m === this.mat ? !tr : false;
    }
  }
}
