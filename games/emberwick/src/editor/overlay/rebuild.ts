// ---- rebuilding the overlay: area edges, the pin, markers, hover, selection, the line being drawn
import * as THREE from "three";
import { terrainH } from "../../core/terrain/height-cache.js";
import type {
  EditorArea,
  EditorHandle,
  EditorPoint,
} from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import type { EditorMats } from "../types-state.js";
import { EDIT, editorRuntime } from "../types-state.js";
import { ED_MARKED } from "../camera-pick.js";
import { edRibbon } from "./ribbon.js";
import type { EditorOutline } from "./outline.js";
import { edCircle, edOutline, padPoly } from "./outline.js";
import { capsule } from "./capsule.js";
import { edSelHandle } from "../selection.js";

const AREA_RING = {
  currentWidth: 0.32,
  otherWidth: 0.22,
  minSegments: 48,
  segmentsPerUnit: 3,
};
const AREA_RING_STYLE = { dash: 1.6, step: 0.8, lift: 0.1, order: 18 };

const PIN_POLE = { radius: 0.05, height: 2.6, segments: 6 };
const PIN_GEM = { radius: 0.42, y: 3.2, stretch: 1.4 };
const PIN_RENDER_ORDER = 22;

const MARKER_LIFT = 0.5;
const MARKER_RENDER_ORDER = 21;
const MARKER_RING_ORDER = 19;
const LIGHT_RING = { radius: 0.6, segments: 20, width: 0.14 };
const GLOAM_RING = { segments: 64, width: 0.3, dash: 1.2 };
const CLEAR_RING = { segments: 48, width: 0.18, dash: 0.8 };
const FLATTEN_RING = { width: 0.18, dash: 0.8 };
const POND_RING = { segments: 48, width: 0.16, dash: 0.8 };

const HOVER_OUTLINE = { width: 0.12, order: 23, lift: 0.12 };
const SELECTED_OUTLINE = { width: 0.16, order: 24, lift: 0.14 };
const LINE_BAND_MARGIN = 0.2;

const HANDLE_DOT_LIFT = 0.3;
const HANDLE_DOT_RENDER_ORDER = 25;

const DRAWING_LINE = { width: 0.14, order: 24, lift: 0.12 };
const DRAWING_BAND = { width: 0.1, dash: 0.7, step: 0.35 };
const DRAWING_PATH_WIDTH = 2.4;

function edClearOv() {
  const ov = EDIT.ov;
  if (!ov) return;
  for (const child of [...ov.children].reverse()) {
    if (child === EDIT.ghost?.group) continue;
    ov.remove(child);
    child.traverse((m) => {
      if (m instanceof THREE.Mesh && !m.userData.keepGeo) m.geometry.dispose();
    });
  }
}

// Every area's edge, yours brightest.
function edAddAreaRings(
  ov: THREE.Group,
  M: EditorMats,
  current: EditorArea | null,
) {
  for (const area of AREAS.list) {
    if (!area.hdr) continue;
    const isCurrent = area === current;
    const { x, z, r } = area.hdr;
    const segments = Math.max(
      AREA_RING.minSegments,
      Math.round(r * AREA_RING.segmentsPerUnit),
    );
    const ring = edRibbon(
      edCircle(x, z, r, segments),
      true,
      isCurrent ? AREA_RING.currentWidth : AREA_RING.otherWidth,
      isCurrent ? M.ring : M.ringDim,
      AREA_RING_STYLE,
    );
    ring.userData.area = area;
    ov.add(ring);
  }
}

// The pin in the middle: drag it to move the whole area.
function edAddPin(ov: THREE.Group, M: EditorMats, area: EditorArea) {
  const { x, z } = area.hdr!;
  const pin = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(
      PIN_POLE.radius,
      PIN_POLE.radius,
      PIN_POLE.height,
      PIN_POLE.segments,
    ),
    M.pin,
  );
  pole.position.y = PIN_POLE.height / 2;
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(PIN_GEM.radius, 0),
    M.pinGem,
  );
  gem.position.y = PIN_GEM.y;
  gem.scale.y = PIN_GEM.stretch;
  EDIT.pinGem = gem;
  pin.add(pole, gem);
  pin.position.set(x, terrainH(x, z), z);
  pin.renderOrder = PIN_RENDER_ORDER;
  pole.renderOrder = gem.renderOrder = PIN_RENDER_ORDER;
  pin.userData.area = area;
  pin.userData.base = pin.position.clone();
  ov.add(pin);
}

function edHandleDot(M: EditorMats, x: number, z: number) {
  const dot = new THREE.Mesh(EDIT.dotGeo, M.dot);
  dot.userData.keepGeo = true;
  dot.position.set(x, terrainH(x, z) + HANDLE_DOT_LIFT, z);
  dot.renderOrder = HANDLE_DOT_RENDER_ORDER;
  return dot;
}

// The ring that shows the reach of a thing that has no body of its own.
function edMarkerRing(h: EditorHandle, M: EditorMats): THREE.Object3D | null {
  const o = h.o!;
  const ring = (
    radius: number,
    segments: number,
    width: number,
    mat: THREE.Material,
    dash?: number,
  ) =>
    edRibbon(edCircle(o.x, o.z, radius, segments), true, width, mat, {
      dash,
      order: MARKER_RING_ORDER,
    });
  switch (h.obj.kind) {
    case "light":
      return ring(
        LIGHT_RING.radius,
        LIGHT_RING.segments,
        LIGHT_RING.width,
        M.light,
      );
    case "gloam":
      return ring(
        o.P.radius!,
        GLOAM_RING.segments,
        GLOAM_RING.width,
        M.gloam,
        GLOAM_RING.dash,
      );
    case "clear":
      return ring(
        o.P.radius!,
        CLEAR_RING.segments,
        CLEAR_RING.width,
        M.clear,
        CLEAR_RING.dash,
      );
    case "flatten":
      return h.fp
        ? edRibbon(h.fp as EditorPoint[], true, FLATTEN_RING.width, M.clear, {
            dash: FLATTEN_RING.dash,
            order: MARKER_RING_ORDER,
          })
        : null;
    case "pond":
      return ring(
        o.P.radius!,
        POND_RING.segments,
        POND_RING.width,
        M.water,
        POND_RING.dash,
      );
    default:
      return null;
  }
}

// Markers for the things that have no body: lights, haunts, cleared and levelled ground.
function edAddMarkers(ov: THREE.Group, M: EditorMats, area: EditorArea) {
  for (const h of area.handles) {
    if (!h.o) continue;
    const add = (m: THREE.Object3D) => {
      m.userData.area = area;
      ov.add(m);
    };
    if (ED_MARKED.has(h.obj.kind) && h.anchor) {
      const marker = new THREE.Mesh(EDIT.markGeo, M.mark);
      marker.userData.keepGeo = true;
      marker.position.set(h.anchor.x, h.anchor.y + MARKER_LIFT, h.anchor.z);
      marker.userData.base = marker.position.clone();
      marker.renderOrder = MARKER_RENDER_ORDER;
      add(marker);
    }
    const ring = edMarkerRing(h, M);
    if (ring) add(ring);
  }
}

// The points an outline is drawn through; lines get a band drawn round them.
function edOutlinePoints(ol: EditorOutline): EditorPoint[] {
  if (!ol.closed) return capsule(ol.pts, ol.w! / 2 + LINE_BAND_MARGIN);
  return ol.pad ? padPoly(ol.pts, ol.pad) : ol.pts;
}

// The hovered thing, and the selected one (always on top).
function edAddHoverAndSelection(ov: THREE.Group, M: EditorMats) {
  const selected = edSelHandle();
  const hovered =
    EDIT.hover && !EDIT.hover.dead && EDIT.hover !== selected
      ? EDIT.hover
      : null;
  if (hovered) {
    const outline = edOutline(hovered);
    if (outline) {
      ov.add(
        edRibbon(edOutlinePoints(outline), true, HOVER_OUTLINE.width, M.hover, {
          order: HOVER_OUTLINE.order,
          lift: HOVER_OUTLINE.lift,
        }),
      );
    }
  }
  if (!selected) return;
  const outline = edOutline(selected);
  if (outline) {
    const mesh = edRibbon(
      edOutlinePoints(outline),
      true,
      SELECTED_OUTLINE.width,
      M.sel,
      {
        order: SELECTED_OUTLINE.order,
        lift: SELECTED_OUTLINE.lift,
      },
    );
    ov.add(mesh);
    EDIT.selMesh = mesh;
  }
  if (AK[selected.obj.kind]?.multi && selected.o) {
    for (const [x, z] of selected.o.pts!) ov.add(edHandleDot(M, x, z));
  }
}

// A line being drawn: the line itself, thin, and the band it will cover.
function edAddDrawingLine(ov: THREE.Group, M: EditorMats) {
  const tool = EDIT.tool;
  if (!tool || !tool.multi || !tool.pts.length) return;
  const kind = AK[tool.kind];
  if (!kind) return;
  const pts = tool.pts.slice();
  if (tool.cur) pts.push([tool.cur.x, tool.cur.z]);
  if (pts.length > 1) {
    ov.add(
      edRibbon(pts, false, DRAWING_LINE.width, M.draw, {
        order: DRAWING_LINE.order,
        lift: DRAWING_LINE.lift,
        round: true,
      }),
    );
    const bandWidth = tool.kind === "path" ? DRAWING_PATH_WIDTH : kind.r * 2;
    ov.add(
      edRibbon(capsule(pts, bandWidth / 2), true, DRAWING_BAND.width, M.draw, {
        order: DRAWING_LINE.order,
        lift: DRAWING_LINE.lift,
        dash: DRAWING_BAND.dash,
        step: DRAWING_BAND.step,
      }),
    );
  }
  for (const [x, z] of tool.pts) ov.add(edHandleDot(M, x, z));
}

export function edRebuildOv() {
  edClearOv();
  const runtime = editorRuntime();
  if (!runtime) return;
  const { mats, ov } = runtime;
  const area = EDIT.area;
  edAddAreaRings(ov, mats, area);
  if (area && area.hdr) {
    edAddPin(ov, mats, area);
    edAddMarkers(ov, mats, area);
  }
  edAddHoverAndSelection(ov, mats);
  edAddDrawingLine(ov, mats);
  EDIT.ver = AREAS.version;
}
