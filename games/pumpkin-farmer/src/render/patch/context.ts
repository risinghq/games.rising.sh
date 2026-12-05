import type { Kit } from "../types.js";
import type { Layout } from "./layout.js";
import type { Pools } from "./pools.js";
import type { RowState } from "./types.js";

/** What every drawing module needs: the kit, the meshes, the fixed layout and each row's draw state. */
export interface PatchContext {
  K: Kit;
  P: Pools;
  L: Layout;
  rows: RowState[];
}
