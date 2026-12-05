// The commercial patch view [slice: patch] (design §4): 7 dynamic rows plus the patch's props elsewhere on the tile
// (the barn pile, honey jars on the hives, a swarm, the volunteer vine). Reads s.patch (see src/sim/patch.js) and never
// mutates it.
//
// Per row: bramble lumps, canes and berries until a row is cleared; tilled soil (darker after watering, via
// world.paintRow); by progress: sprouts (5), spreading vines (20), yellow blossoms in the bee window (40), green fruit
// growing with progress (55), ripe fruit in variety colours, soft fruit slumped (y x 0.8) and darkened, rotten brown
// lumps for a few days. "The field is the store": each variety shows round(slots x stock / yield) pumpkins (16 slots
// large, 28 mini), so a picked-over row visibly empties; rows can hold restocked varieties. Each fruit keeps its slot
// (green ripens in place, a sale removes one), so a row never reshuffles. Leaves droop and yellow when the patch is dry
// (M < 0.3), wear white dust with mildew and brown off when a row is done; squash bugs crawl in a visible cluster; a
// shiny twinkles; a seed-packet stake marks a planned row and a red flag a row that won't make it by Oct 25.
// [B] (plan §3.9, rulings R18) From the day Gran plans October the open rows are tilled furrows (two ridges a row); a planned
// or young row's stake carries a flag naming the weekends it is for ("W2–3"); a sowing day puffs dust along the row, pops
// its flag and sends Biscuit running down it; Water All straightens drooping rows in a wave from the hose end (the perk
// wave, 0.8 s: the only thing that animates a row's leaves, besides their redraw).
// Instance matrices are rewritten only when a row's signature changes (bugs, glints and the swarm animate every frame).
// fx: tap/squash on a row (bounce), patch/ripe (sparkle), patch/watered (splashes), patch/squish (green pop),
//     patch/cut, patch/restock, patch/planted, patch/cleared, patch/honeyCollected, patch/swarm, patch/volunteer.
// Sets K.bloom (blossom positions) so the bees commute to flowering rows.
import * as THREE from "three";
import { PI, clamp, PG, PG_WART, PG_LO, PG_WART_LO, lodFar } from "../kit.js";
import { bugsShown } from "../../sim/hunt.js";
import { brambleGrazed } from "../../sim/mischief.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import { createBiscuitRun } from "./biscuit.js";
import { animateBugs } from "./bugs.js";
import { N } from "./constants.js";
import type { PatchContext } from "./context.js";
import { createFlags } from "./flags.js";
import { createPatchFx } from "./fx.js";
import { buildLayout } from "./layout.js";
import { createPools, disposePools, refreshRowPools } from "./pools.js";
import { animateGlints, animateJars, animateSwarm } from "./props.js";
import { drawPumpkins } from "./pumpkins.js";
import { drawRow, rowSignature } from "./rows.js";
import { newRowState, type RowLike, type RowView } from "./types.js";
import { DEMO_ROWS, view } from "./view.js";
import { drawVolunteer, volunteerSignature } from "./volunteer.js";

export default function createPatchView(K: Kit) {
  const root = new THREE.Group();
  root.name = "patch";
  K.scene.add(root);
  const P = createPools(root),
    L = buildLayout(),
    rows = Array.from({ length: N }, newRowState);
  const ctx: PatchContext = { K, P, L, rows };
  const flags = createFlags(K, root, L, rows),
    run = createBiscuitRun(K);
  let perkPending = false,
    pileSig = "",
    volunteerSig = "";
  const lod = { far: false };
  const bloomPts: THREE.Vector3[] = [];

  function paintSoil(r: number, w: RowView, moisture: number) {
    const wet = clamp((moisture - 0.2) / 0.6, 0, 1),
      key = !w.open ? "scrub" : "soil" + Math.round(wet * 10),
      S = rows[r];
    if (!S || key === S.soil) return;
    S.soil = key;
    K.world.paintRow(r, w.open ? "soil" : "scrub", wet);
  }

  function sync(s: State | null, dt: number, t: number) {
    // the field's pumpkins: their far-off twins while they are a few pixels across (instances keep their matrices)
    const far = lodFar(lod, K.cam?.pxPerUnit ?? Infinity);
    P.pumps.geometry = far ? PG_LO : PG;
    P.warts.geometry = far ? PG_WART_LO : PG_WART;
    const sim: RowLike[] = s?.patch?.rows || (s?.patch ? [] : DEMO_ROWS);
    const moisture = s?.patch?.wet ? (s.patch.moisture ?? 0.6) : 0.6;
    let dirty = false,
      bloomDirty = false;
    if (perkPending) {
      perkPending = false;
      for (const S of rows) if (S.dryDrawn) S.perk = 1e-3;
    }
    const furrowed = !!s?.patch && (!!s.unlocks?.patch || s.clock.year > 1);
    for (let r = 0; r < N; r++) {
      const w = view(sim[r] ?? (s?.patch ? { open: r < 4 } : null)),
        S = rows[r];
      if (!S) continue;
      w.grazed = w.open || !s ? 0 : brambleGrazed(s, r); // [A] Pamela's bites
      w.furrow = furrowed;
      w.flag = s?.patch ? flags.label(s, r, sim[r], w) : null;
      if (S.perk > 0) {
        S.perk += dt;
        if (S.perk > 0.9) S.perk = 0;
      }
      if (S.bounce > 0) S.bounce = Math.max(0, S.bounce - dt * 2.5);
      const bounce = S.bounce > 0 ? Math.sin(S.bounce * PI * 3) * S.bounce : 0;
      const sig = rowSignature(w, S, moisture, bounce);
      paintSoil(r, w, moisture);
      S.bugs = w.open ? bugsShown(w.bugs) : 0;
      S.shiny = w.shiny;
      S.w = w;
      if (sig === S.sig) continue;
      if (
        S.sig.split("|").slice(0, 4).join() !==
        sig.split("|").slice(0, 4).join()
      )
        bloomDirty = true;
      S.sig = sig;
      dirty = true;
      drawRow(ctx, r, w, moisture, bounce);
    }
    const pile = s?.patch
        ? `${JSON.stringify(s.patch.barn)}|${s.owned?.loft ? 1 : 0}`
        : "",
      volunteer = volunteerSignature(s);
    if (pile !== pileSig || volunteer !== volunteerSig) {
      pileSig = pile;
      dirty = true;
    }
    if (volunteer !== volunteerSig) {
      volunteerSig = volunteer;
      drawVolunteer(ctx, s);
    }
    if (dirty) {
      drawPumpkins(ctx, s);
      refreshRowPools(P, rows, !!volunteer);
    }
    if (bloomDirty) {
      bloomPts.length = 0;
      for (let r = 0; r < N; r++) {
        const w = rows[r]?.w,
          lay = L[r];
        if (lay && w?.open && w.planted && w.prog >= 38 && w.prog < 62)
          bloomPts.push(...lay.bloom);
      }
      K.bloom = bloomPts;
    }
    flags.draw(dt, t);
    run.step(dt);
    animateBugs(ctx, dt, t);
    animateGlints(ctx, s, t);
    animateJars(ctx, s, t);
    animateSwarm(ctx, s, t);
  }

  return {
    sync,
    root,
    fx: createPatchFx(ctx, flags, run, () => {
      perkPending = true;
    }),
    dispose() {
      K.scene.remove(root);
      K.bloom = null;
      run.release();
      disposePools(P);
      flags.dispose();
    },
  };
}
