import type { Unit } from "../../types";

export interface CondorContext {
  army: Unit[];
  /** Units already given orders this pass (updated in place). */
  used: Set<number>;
  hqC: { x: number; y: number };
  /** A real attack on the base is under way: no drops, and a loaded Condor sets its squads down at home. */
  threatened: boolean;
  /** Condors on (or held for) a Goliath's lift (ai/goliath.ts liftCondors): never ours to fly. */
  skip?: ReadonlySet<number>;
}
