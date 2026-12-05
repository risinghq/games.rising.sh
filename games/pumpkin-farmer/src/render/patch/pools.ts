// The instanced meshes the patch draws into. Creation order is the scene's child order, so it stays fixed.
import * as THREE from "three";
import {
  PI,
  M,
  PM,
  PG,
  PG_WART,
  STEM,
  ICO0,
  ICO1,
  CYL8,
  BOX,
  pool,
  billboards,
  starTex,
} from "../kit.js";
import {
  N,
  SLOTS,
  LEAVES,
  VINES,
  BLOOMS,
  BUGS,
  ROT,
  BRAM,
  CANES,
  BERRIES,
  PILE,
  JARS,
  SWARM,
  VLEAVES,
} from "./constants.js";
import type { RowState } from "./types.js";

function leafGeometry() {
  const geo = new THREE.CircleGeometry(1, 6);
  const pos = geo.getAttribute("position");
  for (let i = 1; i < pos.count; i++) {
    const f = i % 2 ? 1 : 0.72;
    pos.setXY(i, pos.getX(i) * f, pos.getY(i) * f);
  }
  geo.rotateX(-PI / 2);
  geo.translate(0, 0, 0.5);
  return geo;
}

export function createPools(root: THREE.Group) {
  const pumpMat = PM(0xffffff);
  const pumps = pool(PG, pumpMat, N * SLOTS.mini + PILE + 1, true, root);
  const warts = pool(PG_WART, pumpMat, N * SLOTS.large + PILE, true, root);
  const stems = pool(STEM, M(0x6e6a3e), N * SLOTS.mini + PILE + 1, false, root);
  const leaves = pool(
    leafGeometry(),
    M(0xffffff, { side: THREE.DoubleSide }),
    N * LEAVES + VLEAVES,
    true,
    root,
  );
  const vines = pool(
    new THREE.CylinderGeometry(0.035, 0.035, 1, 4).rotateZ(PI / 2),
    M(0x6f7f4a),
    N * VINES + 3,
    false,
    root,
  );
  const blooms = pool(
    new THREE.ConeGeometry(0.1, 0.18, 5).rotateX(PI),
    M(0xf2c14e, { emissive: 0x5a3a00, emissiveIntensity: 0.3 }),
    N * BLOOMS,
    false,
    root,
  );
  const lumps = pool(ICO1, M(0xffffff), N * (BRAM + ROT), true, root); // brambles and rotten fruit
  const canes = pool(
    new THREE.CylinderGeometry(0.02, 0.035, 1, 4).translate(0, 0.5, 0),
    M(0x6a4a4e),
    N * CANES,
    false,
    root,
  );
  const berries = pool(
    ICO0,
    M(0x3d2a3e, { roughness: 0.5 }),
    N * BERRIES,
    false,
    root,
  );
  const bugs = pool(
    ICO0,
    M(0x2f2a26, { roughness: 0.4 }),
    N * BUGS,
    false,
    root,
  );
  const posts = pool(BOX, M(0xb9a88d), N, false, root);
  const tags = pool(
    BOX,
    M(0xffffff, { emissive: 0x222222, emissiveIntensity: 0.15 }),
    N,
    false,
    root,
  );
  const jars = pool(
    CYL8,
    M(0xd9a443, {
      roughness: 0.3,
      emissive: 0x6a3a00,
      emissiveIntensity: 0.35,
    }),
    JARS,
    false,
    root,
  );
  const swarm = pool(
    ICO0,
    M(0xe8b64a, { emissive: 0x3a2600, emissiveIntensity: 0.3 }),
    SWARM,
    false,
    root,
  );
  const glint = billboards(N + 2, {
    map: starTex(),
    blending: THREE.AdditiveBlending,
  });
  root.add(glint.mesh);
  const ridges = pool(BOX, M(0x6b4a30, { roughness: 1 }), N * 2, false, root);
  return {
    pumps,
    warts,
    stems,
    leaves,
    vines,
    blooms,
    lumps,
    canes,
    berries,
    bugs,
    posts,
    tags,
    jars,
    swarm,
    glint,
    ridges,
  };
}
export type Pools = ReturnType<typeof createPools>;

export function disposePools(P: Pools) {
  for (const im of [
    P.pumps,
    P.warts,
    P.stems,
    P.leaves,
    P.vines,
    P.blooms,
    P.lumps,
    P.canes,
    P.berries,
    P.bugs,
    P.posts,
    P.tags,
    P.jars,
    P.swarm,
    P.glint.mesh,
    P.ridges,
  ])
    im.dispose();
}

/** Skips whole pools that have nothing to show (no draw call, no shadow pass), then uploads the row-drawn ones. */
export function refreshRowPools(
  P: Pools,
  rows: RowState[],
  volunteerShown: boolean,
) {
  const ws = rows.map((S) => S.w);
  P.lumps.visible = ws.some((w) => !w?.open || w.rotten > 0);
  P.canes.visible = P.berries.visible = ws.some((w) => !w?.open);
  P.leaves.visible =
    ws.some((w) => w?.open && w.planted && w.prog >= 5) || volunteerShown;
  P.vines.visible =
    ws.some((w) => w?.open && w.planted && w.prog > 16) || volunteerShown;
  P.blooms.visible = ws.some(
    (w) => w?.open && w.planted && w.prog > 38 && w.prog < 64,
  );
  P.posts.visible = P.tags.visible = ws.some(
    (w) => w?.open && (w.plan || w.late || (w.flag && w.planted)),
  );
  P.ridges.visible = ws.some((w) => w?.open && w.furrow);
  for (const im of [
    P.leaves,
    P.vines,
    P.blooms,
    P.lumps,
    P.canes,
    P.berries,
    P.posts,
    P.tags,
    P.ridges,
  ]) {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
}
