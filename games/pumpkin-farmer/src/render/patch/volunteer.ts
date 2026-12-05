// The volunteer vine: its leaves and runners here, its one pumpkin in pumpkins.ts (green until Oct 1).
import { clamp, hideAt } from "../kit.js";
import { VINE_SPOTS } from "../../sim/layout.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { PatchVolunteer } from "../../sim/state.js";
import { N, LEAVES, VINES, VLEAVES, LEAF_COLS } from "./constants.js";
import type { PatchContext } from "./context.js";
import { tmpC, m4, q, e, p, sc } from "./scratch.js";

export const volunteerGrowth = (s: State | null, vv: PatchVolunteer) =>
  vv.state === "ripe"
    ? 1
    : clamp(((s?.clock.day ?? 0) - vv.day) / Math.max(1, 183 - vv.day), 0, 1);

/** What the volunteer looks like now; the vine is redrawn only when it changes. */
export function volunteerSignature(s: State | null) {
  const vv = s?.patch?.volunteer;
  return vv
    ? `${vv.spot}|${vv.state}|${Math.round(volunteerGrowth(s, vv) * 20)}`
    : "";
}

export function drawVolunteer({ P }: PatchContext, s: State | null) {
  const { leaves, vines } = P;
  const vv = s?.patch?.volunteer,
    sp = vv ? own(VINE_SPOTS, vv.spot) : undefined;
  const k = vv && vv.state !== "harvested" && sp ? volunteerGrowth(s, vv) : 0;
  for (let i = 0; i < VLEAVES; i++) {
    const idx = N * LEAVES + i;
    if (!sp || k <= (i / VLEAVES) * 0.8) {
      hideAt(leaves, idx);
      continue;
    }
    const a = i * 2.4,
      rr = 0.2 + i * 0.07;
    e.set(-0.3, a, 0.2);
    leaves.setMatrixAt(
      idx,
      m4.compose(
        p.set(sp.x + Math.cos(a) * rr, sp.y + 0.08, sp.z + Math.sin(a) * rr),
        q.setFromEuler(e),
        sc.setScalar(0.22 + 0.16 * k),
      ),
    );
    leaves.setColorAt(
      idx,
      tmpC.setHex(LEAF_COLS[i % LEAF_COLS.length] ?? 0x7d9a6a),
    );
  }
  for (let i = 0; i < 3; i++) {
    const idx = N * VINES + i;
    if (!sp || !k) {
      hideAt(vines, idx);
      continue;
    }
    e.set(0, i * 2.1, 0);
    vines.setMatrixAt(
      idx,
      m4.compose(
        p.set(
          sp.x + Math.cos(i * 2.1) * 0.3,
          sp.y + 0.05,
          sp.z - Math.sin(i * 2.1) * 0.3,
        ),
        q.setFromEuler(e),
        sc.set(0.9 * k, 1, 1),
      ),
    );
  }
}
