import * as THREE from "three";
import {
  PI,
  lerp,
  clamp,
  damp,
  M,
  C,
  part,
  mergeLocal,
  BOX,
  CYL8,
} from "../kit.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { State } from "../../sim/types.js";
import type { FxEvent } from "../types.js";
import type { WeighoffCtx, Part } from "./context.js";
import type { Fruit } from "./fruit.js";
import { LIFT, SC, TOP, YAW, smoothK } from "./constants.js";

/** Carrying your giant from the lift spot to the scale: the neighbours' ring or the forklift, and how far along she is. */
export function createLift({ root }: WeighoffCtx) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.06, 6, 36).rotateX(PI / 2),
    M(0xc9a75e, { roughness: 0.6 }),
  );
  ring.visible = false;
  root.add(ring);
  const fork = new THREE.Group();
  fork.visible = false;
  root.add(fork);
  part(BOX, C(0xe5c66b), [0, 0.5, -0.9], [1.1, 0.7, 1.3], [0, 0, 0], fork);
  part(BOX, C(0x3a3f43), [0, 1.3, -0.25], [0.9, 1.6, 0.1], [0, 0, 0], fork);
  for (const sx of [-0.3, 0.3])
    part(BOX, C(0x3a3f43), [sx, 0.12, 0.45], [0.1, 0.06, 1.2], [0, 0, 0], fork);
  for (const [x, z] of [
    [-0.5, -1.4],
    [0.5, -1.4],
    [-0.5, -0.4],
    [0.5, -0.4],
  ] satisfies [number, number][])
    part(
      CYL8,
      C(0x26211e),
      [x, 0.2, z],
      [0.2, 0.15, 0.2],
      [0, 0, PI / 2],
      fork,
    );
  mergeLocal(fork);

  /** p: progress from the lift spot (0) to the scale (1). hop: a bounce each heave adds. */
  const state = { p: 0, want: 0, hop: 0 };
  /** Entries already carried to the scale; they wait on their pallets, not at the lift spot. */
  const lifted = new Set<string>();

  /** Where the lifted giant is now. */
  function position() {
    const p = smoothK(clamp(state.p, 0, 1));
    return {
      x: lerp(LIFT.x, SC.x, p),
      z: lerp(LIFT.z, SC.z, p),
      y: lerp(0, TOP, p) + state.hop * 0.7,
      hop: 0,
    };
  }

  function sync(
    s: State,
    st: WeighoffStep,
    dt: number,
    stepT: number,
    mine: Fruit[],
  ) {
    const active = st.k === "lift";
    state.want = active ? (st.done ? 1 : state.want) : 0;
    if (active && st.auto) state.want = Math.min(1, stepT / 2.4);
    state.p = lerp(state.p, state.want, damp(dt, 4));
    state.hop = Math.max(0, state.hop - dt * 2.6);
    const e = active ? s.weighoff.entries.find((x) => x.id === st.id) : null;
    const F = e
      ? (mine[s.weighoff.entries.filter((x) => x.you).indexOf(e)] ?? null)
      : null;
    ring.visible = active && !!F && st.auto !== "forklift";
    fork.visible = active && st.auto === "forklift";
    if (F) {
      const R = F.size * 1.08 + 0.12;
      ring.position.set(F.x, F.y + F.size * 0.45, F.z);
      ring.scale.set(R, 1, R);
      ring.material.color.setHex(
        st.k === "lift" && st.auto === "ring" ? 0xe5c66b : 0xc9a75e,
      );
      if (fork.visible) {
        fork.position.set(F.x - 1.2, 0, F.z + 0.6);
        fork.rotation.y = YAW + PI * 0.75;
      }
    }
    if (active && st.done) lifted.add(st.id);
    if (
      st.k === "inspect" ||
      st.k === "pretty" ||
      st.k === "weigh" ||
      st.k === "results"
    )
      for (const x of s.weighoff.entries) if (x.you) lifted.add(x.id);
  }

  return {
    state,
    lifted,
    position,
    sync,
    /** A step began: she is on the scale for the inspection, otherwise back at the start. */
    onStep(k: WeighoffStep["k"]) {
      state.want = 0;
      state.p = k === "inspect" ? 1 : 0;
    },
    /** One HEAVE beat: a notch toward the scale, and a bounce (a wobble bounces less). */
    beat(ev: Extract<FxEvent, { type: "weighoff/beat" }>) {
      state.want = Math.min(1, (ev.k + 1) / Math.max(1, ev.n));
      state.hop = ev.grade === "wobble" ? 0.35 : 1;
    },
    heaved() {
      state.want = 1;
    },
    hide() {
      ring.visible = fork.visible = false;
    },
  } satisfies Part;
}
