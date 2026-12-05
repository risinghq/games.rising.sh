import type * as THREE from "three";
import type { World } from "../../../sim/types";
import type { View } from "../../three/view";
import type { Fx } from "../fx";

/** What the views need from the entity renderer. */
export interface GoliathHost {
  v: View;
  world: World;
  fx: Fx;
  /** The group the views' extra meshes (lift cables) go in. */
  group: THREE.Group;
  /** Another unit's rendered ground point and body height (a carrier Condor), or null. */
  unitPose(
    id: number,
  ): { gx: number; gy: number; bh: number; visible: boolean } | null;
}
