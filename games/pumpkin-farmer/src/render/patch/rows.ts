// One row's ground-level scenery, redrawn only when the row's signature changes: brambles, leaves, vines, blossoms,
// furrows, the stake and the fruit slots.
// By progress: sprouts (5), spreading vines (20), yellow blossoms in the bee window (40), green fruit growing with
// progress (55). Leaves droop and yellow when the patch is dry (M < 0.3), wear white dust with mildew and brown off
// when a row is done. Water All straightens drooping rows in a wave from the hose end (the perk wave, 0.8 s).
import { PI, clamp, lerp, smooth, hideAt, VARIETY } from "../kit.js";
import { ROWS } from "../../sim/layout.js";
import { T } from "../../sim/tuning.js";
import { own } from "../../sim/util.js";
import {
  SLOTS,
  VT,
  BRAM_W,
  BRAM_E,
  LEAVES,
  VINES,
  BLOOMS,
  ROT,
  BRAM,
  CANES,
  BERRIES,
  yieldOf,
  type SlotKind,
} from "./constants.js";
import type { PatchContext } from "./context.js";
import type { RowLay } from "./layout.js";
import type { Pools } from "./pools.js";
import { tmpC, tmpC2, m4, q, e, p, sc, mixHex } from "./scratch.js";
import { settle, wantedSlots } from "./slots.js";
import type { RowState, RowView, Slot } from "./types.js";

// Pamela's grazing (plan §3.3; rulings R5: the payoff shows at once): each goat-day clears a sixth of a bramble row's
// lumps, canes and berries, from the east end (the path) inwards. grazed: lumps eaten (sim mischief.brambleGrazed).
const grazedCut = (grazed: number) =>
  grazed > 0 ? BRAM_E - (grazed / BRAM) * (BRAM_E - BRAM_W) : Infinity;

// Brambles until the row is cleared; rotten lumps for a few days after fruit rots.
function drawBrambles(P: Pools, r: number, lay: RowLay, w: RowView) {
  const { lumps, canes, berries } = P;
  const xCut = grazedCut(w.grazed);
  for (let i = 0; i < BRAM; i++) {
    const b = lay.bramble[i],
      k = r * (BRAM + ROT) + i;
    if (!b || w.open || b.x > xCut) {
      hideAt(lumps, k);
      continue;
    }
    e.set(0, b.ry, 0);
    lumps.setMatrixAt(
      k,
      m4.compose(
        p.set(b.x, b.s * b.sy * 0.55, b.z),
        q.setFromEuler(e),
        sc.set(b.s, b.s * b.sy, b.s * 0.9),
      ),
    );
    lumps.setColorAt(k, tmpC.setHex(b.c));
  }
  const nRot =
    w.open && w.v
      ? Math.min(ROT, Math.ceil((ROT * w.rotten) / (yieldOf(w.v) * 0.5)))
      : 0;
  for (let i = 0; i < ROT; i++) {
    const o = lay.rot[i],
      k = r * (BRAM + ROT) + BRAM + i;
    if (!o || i >= nRot) {
      hideAt(lumps, k);
      continue;
    }
    e.set(0.15, o.ry, 0.1);
    lumps.setMatrixAt(
      k,
      m4.compose(
        p.set(o.x, 0.05, o.z),
        q.setFromEuler(e),
        sc.set(o.s, o.s * 0.38, o.s * 0.85),
      ),
    );
    lumps.setColorAt(k, tmpC.setHex(o.c));
  }
  for (let i = 0; i < CANES; i++) {
    const c = lay.cane[i],
      k = r * CANES + i;
    if (!c || w.open || c.x > xCut) {
      hideAt(canes, k);
      continue;
    }
    e.set(c.rx, 0, c.rz);
    canes.setMatrixAt(
      k,
      m4.compose(p.set(c.x, 0, c.z), q.setFromEuler(e), sc.set(1, c.h, 1)),
    );
  }
  for (let i = 0; i < BERRIES; i++) {
    const b = lay.berry[i],
      k = r * BERRIES + i;
    if (!b || w.open || b.x > xCut) {
      hideAt(berries, k);
      continue;
    }
    berries.setMatrixAt(
      k,
      m4.compose(p.set(b.x, b.y + 0.2, b.z), q.identity(), sc.setScalar(0.06)),
    );
  }
}

// Sprout pairs grow into the prototype's spreading leaves; dry droops them; done browns them off.
function drawLeaves(
  P: Pools,
  r: number,
  lay: RowLay,
  S: RowState,
  w: RowView,
  moisture: number,
) {
  const { leaves } = P;
  const prog = w.prog,
    sprout = smooth(prog, 5, 20),
    spread = smooth(prog, 20, 40),
    dry = moisture < T.patch.moisture.dry && !w.done;
  S.dryDrawn = dry && w.planted;
  for (let i = 0; i < LEAVES; i++) {
    const l = lay.leaf[i],
      k = r * LEAVES + i;
    if (!l) continue;
    const visible =
      w.open &&
      w.planted &&
      prog >= 5 &&
      (prog >= 20 || l.k % 2 === 0) &&
      !(w.done && l.k % 3 === 0);
    if (!visible) {
      hideAt(leaves, k);
      continue;
    }
    // droop: 1 while thirsty; just watered, it lifts in a wave from the hose end (x0) along the row (the perk wave)
    const droop = dry
      ? 1
      : S.perk > 0
        ? 1 -
          clamp(
            (S.perk - (0.45 * (l.x - ROWS.x0)) / (ROWS.x1 - ROWS.x0)) / 0.3,
            0,
            1,
          )
        : 0;
    const sc0 = lerp(0.1, 0.22, sprout),
      s =
        lerp(sc0, l.s, spread) *
        (prog >= 20 ? 1 : 0.9) *
        (w.done ? 0.8 : 1) *
        (w.late ? 0.85 : 1);
    const lz = lay.z + l.side * lerp(0.1, l.zo, spread),
      ly = lerp(0.05, l.y, spread) * lerp(1, 0.6, droop) * (w.done ? 0.5 : 1);
    e.set(
      prog < 20 ? -0.6 : l.rx + 0.7 * droop + (w.done ? 0.5 : 0),
      prog < 20 ? (l.side > 0 ? 0 : PI) + l.rz : l.ry,
      l.rz,
    );
    leaves.setMatrixAt(
      k,
      m4.compose(p.set(l.x, ly, lz), q.setFromEuler(e), sc.setScalar(s)),
    );
    let col = tmpC.setHex(l.c);
    if (w.done) col = mixHex(l.c, 0x8f7a52, 0.65);
    else {
      if (w.mildew > 0 && l.mil < 0.3 + w.mildew * 0.65)
        col.lerp(tmpC2.setHex(0xeef0e6), 0.35 + w.mildew * 0.35);
      if (droop > 0) col.lerp(tmpC2.setHex(0xb8ac5e), 0.38 * droop);
      if (w.health < 0.85)
        col.lerp(tmpC2.setHex(0xb8a858), (0.85 - w.health) * 1.4);
    }
    leaves.setColorAt(k, col);
  }
}

// Vines, and the blossoms of the bee window.
function drawVinesAndBlooms(P: Pools, r: number, lay: RowLay, w: RowView) {
  const { vines, blooms } = P;
  const prog = w.prog;
  const vl = w.open && w.planted ? clamp((prog - 16) / 22, 0, 1) : 0;
  for (let i = 0; i < VINES; i++) {
    const v = lay.vine[i],
      k = r * VINES + i;
    if (!v || vl <= 0) {
      hideAt(vines, k);
      continue;
    }
    e.set(0, -Math.atan2(v.z1 - v.z0, v.x1 - v.x0), 0);
    vines.setMatrixAt(
      k,
      m4.compose(
        p.set((v.x0 + v.x1) / 2, 0.07, (v.z0 + v.z1) / 2),
        q.setFromEuler(e),
        sc.set(Math.hypot(v.x1 - v.x0, v.z1 - v.z0) * vl, 1, 1),
      ),
    );
  }
  const bl =
    w.open && w.planted ? smooth(prog, 38, 42) * (1 - smooth(prog, 58, 64)) : 0;
  for (let i = 0; i < BLOOMS; i++) {
    const b = lay.bloom[i],
      k = r * BLOOMS + i;
    if (!b || bl <= 0.01) {
      hideAt(blooms, k);
      continue;
    }
    blooms.setMatrixAt(
      k,
      m4.compose(
        p.set(b.x, b.y + 0.09, b.z),
        q.identity(),
        sc.setScalar(bl * 1.15),
      ),
    );
  }
}

// Two ridges along a tilled row once Gran plans October (and every year after).
function drawFurrows(P: Pools, r: number, lay: RowLay, w: RowView) {
  for (let k = 0; k < 2; k++) {
    const idx = r * 2 + k;
    if (!w.open || !w.furrow || (w.planted && w.prog >= 40)) {
      hideAt(P.ridges, idx);
      continue;
    }
    P.ridges.setMatrixAt(
      idx,
      m4.compose(
        p.set((ROWS.x0 + ROWS.x1) / 2, 0.02, lay.z + (k ? 0.22 : -0.22)),
        q.identity(),
        sc.set(ROWS.x1 - ROWS.x0 + 0.4, 0.05, 0.09),
      ),
    );
  }
}

// A seed packet in the variety's colour on a planned or young row (its weekends on a flag above it);
// a red flag on a row that won't make it.
function drawStake(P: Pools, r: number, lay: RowLay, w: RowView) {
  const { posts, tags } = P;
  if (!(w.open && (w.plan || w.late || (w.flag && w.planted)))) {
    hideAt(posts, r);
    hideAt(tags, r);
    return;
  }
  posts.setMatrixAt(
    r,
    m4.compose(
      p.set(ROWS.x0 - 0.1, 0.5, lay.z + 0.55),
      q.identity(),
      sc.set(0.08, 1.0, 0.08),
    ),
  );
  const hex = w.late
    ? 0xc9553a
    : (own(VARIETY, w.plan || w.v || "")?.cols[0] ?? 0xd8762c);
  e.set(0, 0.6, w.late ? 0 : 0.05);
  tags.setMatrixAt(
    r,
    m4.compose(
      p.set(ROWS.x0 - 0.1 + (w.late ? 0.2 : 0), 0.85, lay.z + 0.55),
      q.setFromEuler(e),
      w.late ? sc.set(0.4, 0.24, 0.03) : sc.set(0.38, 0.46, 0.04),
    ),
  );
  tags.setColorAt(r, tmpC.setHex(hex));
}

// Settles which slots hold which (variety, state); the pumpkins themselves are drawn by pumpkins.ts.
function settlePumpkinSlots(S: RowState, lay: RowLay, w: RowView) {
  if (!w.open || !Object.keys(w.by).length) {
    S.slots = null;
    return;
  }
  const main = w.v || Object.keys(w.by)[0] || "";
  const kind: SlotKind = own(VT, main)?.large === false ? "mini" : "large";
  if (S.kind !== kind || !S.slots) {
    S.kind = kind;
    S.slots = Array.from({ length: SLOTS[kind] }, (): Slot => ({
      c: 0,
      v: null,
    }));
  }
  settle(S.slots, lay[kind].order, wantedSlots(w, SLOTS[kind]));
}

export function drawRow(
  { P, L, rows }: PatchContext,
  r: number,
  w: RowView,
  moisture: number,
  bounce: number,
) {
  const lay = L[r],
    S = rows[r];
  if (!lay || !S) return;
  drawBrambles(P, r, lay, w);
  drawLeaves(P, r, lay, S, w, moisture);
  drawVinesAndBlooms(P, r, lay, w);
  drawFurrows(P, r, lay, w);
  drawStake(P, r, lay, w);
  settlePumpkinSlots(S, lay, w);
  if (S.slots) S.bounceNow = bounce;
}

/** Everything that changes how a row looks: a row is redrawn only when this string changes. */
export function rowSignature(
  w: RowView,
  S: RowState,
  moisture: number,
  bounce: number,
) {
  const bySig = Object.entries(w.by)
    .map(([v, x]) => `${v}${x.green},${x.prime},${x.soft}`)
    .join(";");
  return `${w.open}|${w.v}|${w.planted}|${Math.round(w.prog * 2)}|${bySig}|${Math.ceil(w.rotten / 4)}|${moisture < T.patch.moisture.dry}|${Math.round(w.health * 20)}|${w.mildew > 0 ? Math.round(w.mildew * 6) : 0}|${w.done}|${w.late}|${w.plan}|${bounce.toFixed(3)}|${w.grazed}|${w.furrow}|${w.flag}|${S.perk > 0 ? Math.round(S.perk * 30) : 0}`;
}
