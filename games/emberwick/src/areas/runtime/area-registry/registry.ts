// ---- area registry: the player's own areas, kept in sync with their text -----------------------------------------------------
import * as THREE from "three";
import { worldMat } from "../../../core/materials/world_material.js";
import { scene } from "../../../world/scene.js";
import { terrainRefresh } from "../../../world/terrain.js";
import { vegShow } from "../../../world/vegetation_state.js";
import { refreshGrass } from "../../../world/grass_lifecycle.js";
import { initGlows } from "../../../systems/lighting/glows.js";
import { SURF } from "../../../systems/underground.js";
import { G } from "../../../state.js";
import { SAFE } from "../../../combat/spawning-safe-zones.js";
import {
  EditorArea,
  EditorAreaManager,
  EditorBounds,
  EditorHandle,
} from "../../types.js";
import { bHit, bUnion } from "../../catalogue/bounds.js";
import { aparse } from "../../text/read/parse.js";
import { disposeGroup, release } from "../capture-lifecycle.js";
import {
  AREA_SAVE_DELAY_MS,
  newEditorArea,
  readSavedAreas,
  writeAreasNow,
} from "./storage.js";
import {
  applyParse,
  assignObjectKeys,
  byBuildOrder,
  matchHandles,
} from "./sync_inputs.js";
import { resolveHandle, runFullBuild, runGroundPass } from "./passes.js";
import { settleAreaFolk } from "./folk.js";

export const AREAS: EditorAreaManager = {
  list: [],
  root: null,
  mat: null,
  vegMat: null,
  version: 0,
  next: 1,
  loaded: false,
  saveT: null,
  cur: null,
  saveErr: null,
  init() {
    if (this.root) return;
    this.root = new THREE.Group();
    this.root.name = "areas";
    scene.add(this.root);
    SURF.push(this.root);
    this.mat = worldMat();
    this.vegMat = worldMat({ rough: 0.9 });
  },
  boot() {
    this.init();
    const data = readSavedAreas();
    if (data) {
      this.next = data.next || 1;
      for (const saved of data.areas) {
        const area = newEditorArea(saved.id || "a" + this.next++, saved.text);
        this.list.push(area);
        this.sync(area, true);
      }
      this.cur = data.cur ?? null;
    }
    this.loaded = true;
    initGlows();
  },
  save(now?: boolean) {
    if (this.saveT !== null) clearTimeout(this.saveT);
    if (now) writeAreasNow(this);
    else this.saveT = setTimeout(() => writeAreasNow(this), AREA_SAVE_DELAY_MS);
  },
  byId(id: string) {
    return this.list.find((area) => area.id === id);
  },
  add(text: string) {
    const area = newEditorArea("a" + this.next++, text);
    this.list.push(area);
    this.sync(area);
    this.save();
    return area;
  },
  remove(area: EditorArea) {
    let dirty: EditorBounds | null = null;
    for (const handle of area.handles) {
      dirty = bUnion(dirty, handle.gb);
      dirty = bUnion(dirty, handle.grassB);
      this.destroy(handle);
    }
    area.handles = [];
    this.list = this.list.filter((other) => other !== area);
    if (dirty) {
      const redo = new Set<EditorHandle>();
      this.reground(dirty, redo);
      for (const handle of redo) this.buildPass(handle);
      refreshGrass(dirty.x0, dirty.x1, dirty.z0, dirty.z1);
    }
    initGlows();
    this.version++;
    this.save();
  },
  setText(area: EditorArea, text: string) {
    if (area.text === text) return false;
    area.text = text;
    this.sync(area);
    this.save();
    return true;
  },
  handles() {
    return this.list.flatMap((area) => area.handles);
  },
  // The area whose circle holds the point; the nearest centre wins where circles overlap.
  at(x: number, z: number) {
    let best: EditorArea | null = null,
      bestDistance = Infinity;
    for (const area of this.list) {
      if (!area.hdr) continue;
      const distance = Math.hypot(x - area.hdr.x, z - area.hdr.z);
      if (distance < area.hdr.r && distance < bestDistance) {
        bestDistance = distance;
        best = area;
      }
    }
    return best;
  },
  // text → world: rebuild only what changed (and whatever stands on ground that changed)
  sync(area: EditorArea, quiet?: boolean) {
    applyParse(area, aparse(area.text));
    assignObjectKeys(area.objs);
    const { kept, fresh, leftover } = matchHandles(area);
    let terrain: EditorBounds | null = null,
      grass: EditorBounds | null = null;
    for (const handle of leftover) {
      terrain = bUnion(terrain, handle.gb);
      grass = bUnion(grass, handle.grassB);
      if (!quiet) this.forgetFires(handle);
      this.destroy(handle);
    }
    area.handles = kept;
    fresh.sort(byBuildOrder);
    for (const handle of fresh) {
      this.groundPass(handle);
      terrain = bUnion(terrain, handle.gb);
      grass = bUnion(grass, handle.grassB);
    }
    const redo = new Set(fresh);
    if (terrain) this.reground(terrain, redo);
    const buildOrder = [...redo].sort(byBuildOrder);
    for (const handle of buildOrder) this.buildPass(handle);
    for (const touched of new Set(buildOrder.map((handle) => handle.area)))
      this.settleFolk(touched);
    const changed = bUnion(terrain, grass);
    if (changed) refreshGrass(changed.x0, changed.x1, changed.z0, changed.z1); // last, once the houses are up (no grass grows indoors)
    if (!quiet) {
      initGlows();
      SAFE.t = 0;
    }
    this.version++;
    return area;
  },
  // the ground changed under `bounds`: re-bake it, and take down anything that stood on it (to be built again)
  reground(bounds: EditorBounds, redo: Set<EditorHandle>) {
    terrainRefresh(bounds.x0, bounds.x1, bounds.z0, bounds.z1, true, true);
    for (const handle of this.handles()) {
      if (redo.has(handle) || !handle.cap || !bHit(handle.bb, bounds)) continue;
      this.unbuild(handle);
      redo.add(handle);
    }
  },
  resolve: resolveHandle,
  groundPass: runGroundPass,
  buildPass(handle: EditorHandle) {
    runFullBuild(handle, this.root!, this.mat!, this.vegMat!);
  },
  unbuild(handle: EditorHandle) {
    if (handle.cap) {
      release(handle.cap);
      handle.cap = null;
    }
    if (handle.group) {
      disposeGroup(handle.group);
      handle.group = null;
    }
    handle.building = null;
  },
  destroy(handle: EditorHandle) {
    this.unbuild(handle);
    if (handle.gcap) {
      release(handle.gcap);
      handle.gcap = null;
    }
    for (const veg of handle.veg) vegShow(veg, true);
    handle.veg = [];
    handle.pads = [];
    handle.paths = [];
    handle.dead = true;
  },
  // an edited fire starts from what the text says, not from what happened to it last
  forgetFires(handle: EditorHandle) {
    if (!handle.cap) return;
    for (const fire of handle.cap.kfires) delete G.fires[fire.id];
  },
  // folk inside a custom house belong to it (so they hide with its floors); wanderers get a round to walk
  settleFolk: settleAreaFolk,
};
