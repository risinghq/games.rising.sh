import type { Unit } from "../../types";
import type { Point } from "./memo";

export interface AirliftContext {
  /** All our units on the field. */
  mine: Unit[];
  /** The army on home land (combat units). */
  army: Unit[];
  /** Units already given orders this pass (updated in place). */
  used: Set<number>;
  hqC: Point;
  /** Enemy units we can see. */
  seen: Unit[];
  /** A real attack on the base is under way: no new lifts board. */
  threatened: boolean;
  /** Condors on (or held for) a Goliath's lift (ai/goliath.ts liftCondors): never the airlift's to fly. */
  skip?: ReadonlySet<number>;
}
