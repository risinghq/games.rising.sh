// Packs every visible pumpkin into the front of its pool and draws only that many instances (hidden slots cost no
// vertices; a full patch is ~140 pumpkins). The field, the barn pile and the volunteer pumpkin share the pools.
// Soft fruit is slumped (y x 0.8) and darkened.
import type * as THREE from "three";
import { clamp, lerp, VARIETY, GREENS, PG_WART } from "../kit.js";
import { VINE_SPOTS } from "../../sim/layout.js";
import { T } from "../../sim/tuning.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import { N, PILE, dtmOf } from "./constants.js";
import type { PatchContext } from "./context.js";
import { PILE_AT } from "./layout.js";
import type { Pools } from "./pools.js";
import { tmpC, m4, q, e, p, sc, mixHex } from "./scratch.js";
import type { VarietyArt } from "./types.js";
import { volunteerGrowth } from "./volunteer.js";

type PutPumpkin = (
  wart: boolean,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  sxz: number,
  sy: number,
  hex: number | THREE.Color,
  V: VarietyArt,
) => void;

// Hands out the next free instance in the right pool; finish() sets each pool's count and uploads it.
function startBatch({ pumps, warts, stems }: Pools) {
  let np = 0,
    nw = 0,
    ns = 0;
  const put: PutPumpkin = (wart, x, y, z, rx, ry, rz, sxz, sy, hex, V) => {
    const im = wart ? warts : pumps,
      k = wart ? nw++ : np++;
    e.set(rx, ry, rz);
    im.setMatrixAt(
      k,
      m4.compose(p.set(x, y, z), q.setFromEuler(e), sc.set(sxz, sy, sxz)),
    );
    im.setColorAt(k, typeof hex === "number" ? tmpC.setHex(hex) : hex);
    e.set(rx * 2, 0, rz * 2);
    stems.setMatrixAt(
      ns++,
      m4.compose(
        p.set(x, y + V.geo.userData.top * sy - 0.03, z),
        q.setFromEuler(e),
        sc.setScalar(sxz * 2.4),
      ),
    );
  };
  const finish = () => {
    pumps.count = np;
    warts.count = nw;
    stems.count = ns;
    for (const im of [pumps, warts, stems]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  };
  return { put, finish };
}

function putFieldPumpkins({ L, rows }: PatchContext, put: PutPumpkin) {
  for (let r = 0; r < N; r++) {
    const S = rows[r];
    if (!S || !S.slots || !S.w?.open) continue;
    const w = S.w;
    const set = S.kind ? L[r]?.[S.kind] : undefined,
      bounce = S.bounceNow || 0;
    if (!set) continue;
    for (let i = 0; i < S.slots.length; i++) {
      const slot = S.slots[i];
      if (!slot) continue;
      const { c, v } = slot,
        sl = set.s[i],
        V = v ? own(VARIETY, v) : undefined;
      if (!c || !V || !sl) continue;
      const home = v === w.v && w.planted;
      const fp = home
          ? clamp((w.prog - 55) / Math.max(1, dtmOf(v ?? "") - 55), 0, 1)
          : 1,
        greenS = lerp(0.35, 0.95, fp);
      const sz = lerp(V.s[0], V.s[1], sl.u) * (c === 1 ? greenS : 1),
        soft = c === 3;
      const sy =
          sz *
          V.sy *
          (soft ? T.patch.aging.softSlump * 0.85 : 1) *
          (1 - bounce * 0.3),
        sxz = sz * (1 + bounce * 0.15) * (soft ? 1.1 : 1);
      const hex =
        c === 1
          ? (GREENS[(sl.c * 3) | 0] ?? 0x7d9550)
          : (V.cols[(sl.c * V.cols.length) | 0] ?? 0xd8762c);
      put(
        V.geo === PG_WART,
        sl.x,
        0,
        sl.z,
        sl.rx + (soft ? 0.22 : 0),
        sl.ry,
        sl.rz + (soft ? 0.12 : 0),
        sxz,
        sy,
        soft ? mixHex(hex, 0x5a3d28, 0.58) : hex,
        V,
      );
    }
  }
}

// Scaled to the barn's capacity, in the barn's mix of varieties.
function putBarnPile(s: State | null, put: PutPumpkin) {
  const barn = s?.patch?.barn || {},
    cap = s?.patch && (s.owned?.loft ? T.patch.barn.loft : T.patch.barn.cap);
  const total = Object.values(barn).reduce((a, b) => a + b, 0),
    shown = cap ? Math.min(PILE, Math.ceil((PILE * total) / cap)) : 0;
  const mix = Object.entries(barn)
    .filter(([, n]) => n > 0)
    .flatMap(([v, n]) =>
      Array(Math.max(1, Math.round((shown * n) / Math.max(1, total)))).fill(v),
    );
  for (let i = 0; i < shown; i++) {
    const a = PILE_AT[i];
    if (!a) continue;
    const v = mix[i % Math.max(1, mix.length)] || "classic",
      V = own(VARIETY, v) ?? VARIETY.classic,
      sz = lerp(V.s[0], V.s[1], a.u) * 0.9;
    put(
      V.geo === PG_WART,
      a.x,
      a.y,
      a.z,
      0,
      a.ry,
      0,
      sz,
      sz * V.sy,
      V.cols[(a.c * V.cols.length) | 0] ?? 0xd8762c,
      V,
    );
  }
}

// The volunteer vine's one pumpkin, green until Oct 1.
function putVolunteerPumpkin(s: State | null, put: PutPumpkin) {
  const vv = s?.patch?.volunteer;
  if (!vv || vv.state === "harvested") return;
  const sp = own(VINE_SPOTS, vv.spot),
    k = volunteerGrowth(s, vv);
  if (!sp || k <= 0.35) return;
  const V = VARIETY.classic,
    sz = lerp(0.12, 0.4, (k - 0.35) / 0.65);
  put(
    false,
    sp.x + 0.25,
    sp.y,
    sp.z + 0.1,
    0,
    1.3,
    0,
    sz,
    sz,
    vv.state === "ripe"
      ? vv.shiny
        ? 0xf0a040
        : (V.cols[0] ?? 0xd8762c)
      : (GREENS[1] ?? 0x7d9550),
    V,
  );
}

export function drawPumpkins(ctx: PatchContext, s: State | null) {
  const batch = startBatch(ctx.P);
  putFieldPumpkins(ctx, batch.put);
  putBarnPile(s, batch.put);
  putVolunteerPumpkin(s, batch.put);
  batch.finish();
}
