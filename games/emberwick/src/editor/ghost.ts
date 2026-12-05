// ---- the ghost: a see-through copy of what you're about to place -------------------------------------------------------------
import * as THREE from "three";
import { terrainH } from "../core/terrain/height_cache.js";
import type {
  EditorArea,
  EditorHandle,
  EditorHeader,
  EditorObject,
} from "../areas/types.js";
import { disposeGroup, release } from "../areas/runtime/capture-lifecycle.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { EDIT, editorRuntime } from "./types_state.js";
import { edToolLooks } from "./tool_looks.js";

export function edGhostClear() {
  const g = EDIT.ghost;
  if (!g) return;
  const overlay = EDIT.ov;
  if (g.group && overlay) {
    overlay.remove(g.group);
    disposeGroup(g.group);
  }
  EDIT.ghost = null;
}
export function edGhostBuild(at: { x: number; z: number }) {
  edGhostClear();
  const T = EDIT.tool,
    a = EDIT.area,
    runtime = editorRuntime();
  if (!T || T.multi || !runtime) return;
  const hdr: EditorHeader =
    a && a.hdr
      ? a.hdr
      : { x: at.x, z: at.z, r: 24, name: "New place", title: "" };
  const obj: EditorObject = {
    kind: T.kind,
    variant: T.variant,
    name: "",
    p: { at: [at.x - hdr.x, at.z - hdr.z] },
    key: "ghost",
    line0: 0,
    line1: 0,
    comment: "",
  };
  edToolLooks(T, obj);
  const fake: EditorArea = {
    id: "ghost",
    text: "",
    hdr,
    objs: [],
    errs: [],
    handles: [],
  };
  const h: EditorHandle = {
    area: fake,
    obj,
    sig: "",
    fid: "ghost:" + T.kind,
    group: null,
    cap: null,
    gcap: null,
    veg: [],
    pads: [],
    paths: [],
    plants: new Map(),
    gb: null,
    grassB: null,
    bb: null,
  };
  AREAS.buildPass(h);
  if (h.cap) {
    const chars = h.cap.chars;
    release(h.cap);
    for (const c of chars) c.root.visible = true;
  }
  h.group!.parent?.remove(h.group!);
  h.group!.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.material = runtime.mats.ghost;
      m.castShadow = false;
    }
  });
  runtime.ov.add(h.group!);
  EDIT.ghost = {
    group: h.group!,
    x: at.x,
    z: at.z,
    y: terrainH(at.x, at.z),
    rot: T.rot || 0,
    shape: T.shape,
    kind: T.kind,
    variant: T.variant,
  };
}
export function edGhostMove(p: { x: number; z: number }) {
  const g = EDIT.ghost,
    T = EDIT.tool;
  if (!T || T.multi) return;
  if (
    !g ||
    g.kind !== T.kind ||
    g.variant !== T.variant ||
    g.rot !== (T.rot || 0) ||
    g.shape !== T.shape ||
    Math.hypot(p.x - g.x, p.z - g.z) > 40
  ) {
    edGhostBuild(p);
    return;
  }
  g.group.position.set(p.x - g.x, terrainH(p.x, p.z) - g.y, p.z - g.z);
  g.group.visible = true;
}
