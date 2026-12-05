import * as THREE from "three";
import { clearMat } from "../../three/materials";
import { ModelBuilder } from "../../three/builder";
import { TRACK } from "../../three/model-kit";
import { modelMesh } from "../../three/models";
import type { GoliathRig } from "../../three/goliath";
import type { GoliathHost } from "./host";

/** A carried Goliath hangs this high (tiles, its feet clear of the ground). */
export const LIFT_H = 0.55;
/** A Condor carrying a Goliath flies this far above the top of it (tiles). */
export const CARRY_CLEAR = 0.5;

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** A lift cable: a unit-tall dark steel box, stretched between a Condor and a pauldron (shared, never disposed). */
let cableGeo: THREE.BufferGeometry | null = null;
function cable(): THREE.Mesh {
  if (!cableGeo) {
    const b = new ModelBuilder();
    b.box(1, 1, 1, [0, 0.5, 0], TRACK);
    cableGeo = b.build();
  }
  const m = modelMesh(cableGeo, false);
  m.userData.clear = true;
  m.material = clearMat("normal"); // (drawn over the fog, like the Goliath it holds up)
  return m;
}

/** Where the Goliath is, for stretching its cables. */
export interface CableAnchor {
  visible: boolean;
  /** Body height of the Goliath. */
  bh: number;
  /** Height of its top above its body point. */
  top: number;
}

/**
 * The four cables from a lifted Goliath's pauldrons up to its two carrier
 * Condors. They stay on the Condors while it eases down after a set-down.
 */
export class LiftCables {
  private meshes: THREE.Mesh[] = [];
  /** The Condors of its last lift. */
  private carriers: [number, number] | null = null;

  constructor(
    private readonly host: GoliathHost,
    private readonly rig: GoliathRig,
  ) {}

  hide(): void {
    for (const c of this.meshes) c.visible = false;
  }

  /** `lift` is the sim's carriers while a lift is on; `hangH` how high the Goliath hangs. */
  update(
    lift: [number, number] | undefined,
    carrying: boolean,
    hangH: number,
    at: CableAnchor,
  ): void {
    if (lift) this.carriers = lift;
    else if (hangH <= 0.05) this.carriers = null;
    this.stretch(
      lift ?? this.carriers,
      carrying || (!!this.carriers && hangH > 0.05),
      at,
    );
  }

  /** The cables from each carrier Condor's belly to its pauldron, two a side (hidden when there's no lift). */
  private stretch(
    carriers: [number, number] | null,
    show: boolean,
    at: CableAnchor,
  ): void {
    if (!show || !carriers || !at.visible) {
      this.hide();
      return;
    }
    while (this.meshes.length < 4) {
      const c = cable();
      this.host.group.add(c);
      this.meshes.push(c);
    }
    for (let side = 0; side < 2; side++) {
      const cp = this.host.unitPose(carriers[side]!);
      for (let n = 0; n < 2; n++) {
        const c = this.meshes[side * 2 + n]!;
        if (!cp) {
          c.visible = false;
          continue;
        }
        this.rig.point(
          side ? "shoulderR" : "shoulderL",
          [side ? 0.1 : -0.1, 0.24, n ? 0.16 : -0.16],
          tmp,
        );
        // (a Condor out of sight has no height on show: where it would fly, above the Goliath)
        tmp2.set(
          cp.gx,
          (cp.visible ? cp.bh : at.bh + at.top + CARRY_CLEAR) - 0.08,
          cp.gy,
        );
        const len = tmp.distanceTo(tmp2);
        c.visible = len > 0.05;
        c.position.copy(tmp);
        c.quaternion.setFromUnitVectors(UP, tmp2.sub(tmp).normalize());
        c.scale.set(0.03, len, 0.03);
      }
    }
  }

  dispose(): void {
    for (const c of this.meshes) this.host.group.remove(c);
    this.meshes = [];
  }
}
