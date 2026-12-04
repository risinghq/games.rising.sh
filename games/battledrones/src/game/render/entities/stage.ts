import type * as THREE from "three";
import type { World } from "../../../sim/types";
import type { View } from "../../three/view";
import type { Fx } from "../fx";
import type { View3 } from "./views";

/** What every part of the entity renderer draws into: the scene, the world, and the views by entity id. */
export interface Stage {
  readonly v: View;
  readonly world: World;
  readonly fx: Fx;
  readonly group: THREE.Group;
  readonly views: Map<number, View3>;
}

/** A squad dropped out of a Condor (or bailing out of a falling one) at (x, y). */
export interface Drop {
  carrierId: number;
  x: number;
  y: number;
  bailout: boolean;
}
