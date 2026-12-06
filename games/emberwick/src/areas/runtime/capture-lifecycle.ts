// ---- building it into the world --------------------------------------------------------------------------------------------
// every list a builder can add to; what an object added is remembered so it can be taken away again
import * as THREE from "three";
import { PHYS, gridRemove } from "../../core/physics.js";
import { CARVES, PADS } from "../../core/terrain/layout.js";
import { fadeGroups } from "../../core/fade-groups.js";
import { emitters } from "../../core/emitters.js";
import {
  ANIMS,
  BUBBLERS,
  FIRES,
  SMOKES,
  SPARKLES,
} from "../../props/context.js";
import { BUILDINGS, DOORS } from "../../core/geometry/building-state.js";
import { CANOPIES, NO_GRASS, PATHS } from "../../world/scene.js";
import { KFIRES } from "../../core/kfires.js";
import { ANIMALS, CHARS } from "../../chars/models/parts.js";
import { BLOB_GEO } from "../../chars/models/blob-shadow.js";
import { CUT } from "../../systems/cutaway.js";
import { INTERACT, SPOTS } from "../../systems/interaction-state.js";
import { MAPDOTS } from "../../ui/shared.js";
import { DLG } from "../../dialog/dialogue.js";
import { BREAKABLES, REVEALS } from "../../magic/magic-types-config.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";
import type {
  EditorCapture,
  EditorCaptureKey,
  EditorWorldLists,
} from "../types.js";

const AREG = (): EditorWorldLists => ({
  cols: PHYS.cols,
  walks: PHYS.walks,
  emitters,
  fires: FIRES,
  smokes: SMOKES,
  bubblers: BUBBLERS,
  sparkles: SPARKLES,
  anims: ANIMS,
  kfires: KFIRES,
  chars: CHARS,
  animals: ANIMALS,
  spots: SPOTS,
  zones: COMBAT.zones,
  canopies: CANOPIES,
  mapdots: MAPDOTS,
  buildings: BUILDINGS,
  doors: DOORS,
  fades: fadeGroups,
  nograss: NO_GRASS,
  pads: PADS,
  paths: PATHS,
  carves: CARVES,
  reveals: REVEALS,
  breakables: BREAKABLES,
});
const AREA_REGISTRY_KEYS: EditorCaptureKey[] = Object.keys(
  AREG(),
) as EditorCaptureKey[];
export function capture(fn: () => void): EditorCapture {
  // runs a builder; whatever it added to the world's lists comes back (even if it failed halfway)
  const lists = AREG();
  const starts = Object.fromEntries(
    AREA_REGISTRY_KEYS.map((key) => [key, lists[key].length]),
  ) as Record<EditorCaptureKey, number>;
  const out = Object.fromEntries(
    AREA_REGISTRY_KEYS.map((key) => [key, []]),
  ) as unknown as EditorCapture;
  out.err = null;
  try {
    fn();
  } catch (e: unknown) {
    out.err = e;
  }
  for (const key of AREA_REGISTRY_KEYS) {
    const captureList = <K extends EditorCaptureKey>(listKey: K) => {
      Object.assign(out, { [listKey]: lists[listKey].slice(starts[listKey]) });
    };
    captureList(key);
  }
  return out;
}
function removeMany<T>(arr: T[], list: readonly T[] | null | undefined) {
  if (!list || !list.length) return;
  const s = new Set(list);
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (!s.has(arr[i])) arr[j++] = arr[i];
  arr.length = j;
}
export function release(cap: EditorCapture) {
  if (!cap) return;
  for (const c of cap.cols) gridRemove(PHYS.cgrid, c);
  for (const w of cap.walks) gridRemove(PHYS.wgrid, w);
  const lists = AREG();
  for (const key of AREA_REGISTRY_KEYS) {
    const releaseList = <K extends EditorCaptureKey>(listKey: K) => {
      removeMany<EditorWorldLists[K][number]>(lists[listKey], cap[listKey]);
    };
    releaseList(key);
  }
  if (CUT.b && cap.buildings.includes(CUT.b)) {
    CUT.b = null;
    CUT.f = 0;
  }
  for (const g of cap.fades) {
    g.mat.dispose();
    if (g.glassMat) g.glassMat.dispose();
  }
  for (const e of cap.chars) {
    e.root.visible = false;
    if (DLG.c === e) DLG.c = null;
    if (INTERACT.cur && INTERACT.cur.c === e) INTERACT.cur = null;
  }
}
export function disposeGroup(g: THREE.Object3D) {
  g.traverse((m) => {
    if (
      m instanceof THREE.Mesh &&
      !m.userData.keepGeo &&
      m.geometry !== BLOB_GEO
    )
      m.geometry.dispose();
    if (m instanceof THREE.InstancedMesh) m.dispose();
  });
  if (g.parent) g.parent.remove(g);
}
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error)
    return String(error.message);
  return String(error);
}
