import * as THREE from "three";
import { shade } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { Batch } from "../../core/geometry/batches.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import { colBox } from "../../core/physics.js";
import type { GeomColor } from "../../props/context.js";
import { MET, WOOD } from "../../props/context.js";
import { flowerBox } from "../../props/lights_plants.js";
import type { GeomOpening } from "../../core/geometry/building_state.js";
import { DOORS, withLocal } from "../../core/geometry/building_state.js";
import type { WallPlan } from "./wall_plan.js";
import { addWallPiece } from "./wall_plan.js";

const OPENING_FRAME_WIDTH = 0.09;

export function addWallOpening(plan: WallPlan, op: GeomOpening) {
  const { bottom, top, style } = plan;
  const a = op.x - op.w / 2;
  const b = op.x + op.w / 2;
  const sillY = bottom + op.b;
  const lintelY = Math.min(top, sillY + op.h);
  if (op.type === "open") {
    if (lintelY < top - 0.01) addWallPiece(plan, a, b, lintelY, top);
    return;
  }
  if (sillY > bottom + 0.001) addWallPiece(plan, a, b, bottom, sillY);
  if (lintelY < top - 0.001) addWallPiece(plan, a, b, lintelY, top);
  if (op.type === "window") colBox(op.x, 0, op.w, plan.thickness, bottom, top);
  const frameColor = op.frame ?? style.trim ?? WOOD.dark;
  addOpeningFrame(plan, op, sillY, lintelY, frameColor);
  if (op.type === "window") addWindow(plan, op, sillY, lintelY, frameColor);
  if (op.type === "door") addDoor(plan, op, sillY, lintelY);
}

// Trim around the opening, on both faces.
function addOpeningFrame(
  plan: WallPlan,
  op: GeomOpening,
  sillY: number,
  lintelY: number,
  color: GeomColor,
) {
  const t = plan.thickness;
  const isDoor = op.type === "door";
  for (const s of [-1, 1]) {
    box(
      op.x + s * (op.w / 2 + OPENING_FRAME_WIDTH / 2 - 0.02),
      sillY - (isDoor ? 0 : 0.05),
      0,
      OPENING_FRAME_WIDTH,
      lintelY - sillY + (isDoor ? 0.08 : 0.12),
      t + 0.08,
      color,
      PAT.PLANK,
    );
  }
  box(op.x, lintelY - 0.02, 0, op.w + 0.14, 0.12, t + 0.1, color, PAT.PLANK);
}

function addWindow(
  plan: WallPlan,
  op: GeomOpening,
  sillY: number,
  lintelY: number,
  frameColor: GeomColor,
) {
  const t = plan.thickness;
  const height = lintelY - sillY;
  box(
    op.x,
    sillY - 0.08,
    0.04,
    op.w + 0.22,
    0.08,
    t + 0.18,
    plan.style.sill ?? shade(frameColor, 1.1),
    PAT.PLANK,
  );
  box(op.x, sillY, 0, 0.05, height, 0.06, frameColor);
  if (op.h > 0.9)
    box(op.x, sillY + height * 0.55, 0, op.w, 0.05, 0.06, frameColor);
  addWindowGlass(plan, op, sillY, height);
  if (op.shutters) addWindowShutters(t, op, sillY, height, op.shutters);
  if (op.flowers) flowerBox(op.x, sillY - 0.3, t / 2 + 0.12, 0, op.w + 0.1);
}

function addWindowGlass(
  plan: WallPlan,
  op: GeomOpening,
  sillY: number,
  height: number,
) {
  const glassBatch = plan.group.glass();
  const stained = (op.glass || "lead") === "stained";
  box(
    op.x,
    sillY,
    0,
    op.w,
    height,
    0.02,
    stained ? 0xffffff : 0xb9d3dc,
    stained ? PAT.STAINED : PAT.LEAD,
    { to: glassBatch, uv: stained ? 2 : 1, em: stained ? -1.6 : -1.1, occ: 1 },
  );
}

function addWindowShutters(
  t: number,
  op: GeomOpening,
  sillY: number,
  height: number,
  color: GeomColor,
) {
  for (const s of [-1, 1]) {
    B.push(op.x + s * (op.w / 2 + 0.02), sillY, t / 2 + 0.02, s * -0.35);
    const x = s * (op.w / 4 + 0.02);
    box(x, 0, 0.03, op.w / 2 + 0.04, height, 0.04, color, PAT.PLANK);
    box(
      x,
      height * 0.25,
      0.055,
      op.w / 2 - 0.06,
      0.05,
      0.02,
      shade(color, 0.7),
    );
    box(x, height * 0.7, 0.055, op.w / 2 - 0.06, 0.05, 0.02, shade(color, 0.7));
    B.pop();
  }
}

// A door is its own mesh so it can swing: it hangs from a hinge at its left edge.
function addDoor(
  plan: WallPlan,
  op: GeomOpening,
  sillY: number,
  lintelY: number,
) {
  const height = lintelY - sillY;
  const width = op.w;
  const hinge = B.m
    .clone()
    .multiply(
      new THREE.Matrix4().makeTranslation(op.x - width / 2 + 0.02, sillY, 0),
    );
  const doorBatch = new Batch();
  withLocal(() => {
    B.to(doorBatch);
    const color = op.color ?? WOOD.red;
    box(
      width / 2 - 0.02,
      0,
      0,
      width - 0.06,
      height - 0.03,
      0.07,
      color,
      PAT.PLANK,
      { occ: 1 },
    );
    for (const y of [0.25, height - 0.45]) {
      box(
        width / 2 - 0.02,
        y,
        0.045,
        width - 0.16,
        0.08,
        0.02,
        MET.iron,
        PAT.METAL,
      );
    }
    box(
      width - 0.2,
      height * 0.47,
      0.06,
      0.05,
      0.12,
      0.04,
      MET.brass,
      PAT.METAL,
    );
    box(
      width - 0.2,
      height * 0.47,
      -0.06,
      0.05,
      0.12,
      0.04,
      MET.brass,
      PAT.METAL,
    );
  });
  const mesh = new THREE.Mesh(doorBatch.toGeometry(), plan.group.mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(hinge);
  plan.group.extra.push(mesh);
  const c = B.wp(op.x, sillY, 0);
  DOORS.push({
    mesh,
    base: hinge,
    ang: 0,
    target: 0,
    x: c.x,
    y: c.y,
    z: c.z,
    open: op.openAng ?? 1.75,
    grp: plan.group,
  });
}
