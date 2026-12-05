// ---- ambient particle sources ------------------------------------------------------------------------
import { R, TAU, pick, rnd } from "../core/shared.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { BUBBLERS, FIRES, SMOKES, SPARKLES } from "../props/context.js";
import type { Building } from "../core/geometry/building_state.js";
import { CANOPIES } from "../world/scene.js";
import { grassBlocked } from "../world/grass_rules.js";
import { UG } from "../under/state.js";
import { CHARS } from "../chars/models/parts.js";
import { PARTY, player } from "../chars/population/placement.js";
import { PS, _pc } from "./particles.js";
import { NIGHT } from "./lighting/light_pool.js";
import { CUT } from "./cutaway.js";
import { ugEffects } from "./underground.js";
import { CAM } from "./camera.js";
import { EDITOR } from "../editor/api.js";

const PT = { leaf: 0, ff: 0 };
function hiddenSrc(s: { ug?: boolean; b?: Building | null; f?: number }) {
  if (s.ug) return !UG.ugShown;
  if (UG.surfHidden || UG.dir > 0) return true;
  return CUT.enabled && s.b && CUT.b === s.b && s.f! > CUT.f;
}
export function updateEffects(dt: number, t: number) {
  const px = EDITOR.active ? CAM.tgt.x : player.x,
    pz = EDITOR.active ? CAM.tgt.z : player.z,
    surf = !UG.surfHidden && UG.dir <= 0;
  ugEffects(dt, t);
  for (const s of SMOKES) {
    if (!surf) break;
    if (Math.abs(s.p.x - px) > 60 || Math.abs(s.p.z - pz) > 60) continue;
    if (s.when && !s.when()) continue; // a chimney over a cold hearth
    s.acc += dt * s.rate;
    while (s.acc > 1) {
      s.acc--;
      PS.n.spawn(
        s.p.x + rnd(-0.1, 0.1),
        s.p.y,
        s.p.z + rnd(-0.1, 0.1),
        0.25 + rnd(-0.1, 0.1),
        rnd(0.7, 1.0),
        0.12,
        rnd(4, 6),
        0.5,
        2.6,
        _pc.set(NIGHT > 0.5 ? 0x5a5a66 : 0xb8b4ae),
        0.42,
        0,
        { drag: 0.15 },
      );
    }
  }
  for (const f of FIRES) {
    if (f.kf && (!f.kf.lit || f.kf.kind === "ghost" || f.kf.kind === "wisp"))
      continue;
    if (Math.abs(f.p.x - px) > 40 || Math.abs(f.p.z - pz) > 40 || hiddenSrc(f))
      continue;
    const fl = f.ug ? 1 : 0;
    if (R() < dt * 9 * f.s)
      PS.a.spawn(
        f.p.x + rnd(-0.15, 0.15) * f.s,
        f.p.y + 0.05,
        f.p.z + rnd(-0.08, 0.08) * f.s,
        0,
        rnd(0.6, 1.0),
        0,
        rnd(0.35, 0.6),
        0.5 * f.s,
        0.12,
        _pc.set(pick([0xff8a2a, 0xffb347])),
        0.7,
        0,
        { ly: fl },
      );
    if (R() < dt * (f.forge ? 6 : 2.5))
      PS.a.spawn(
        f.p.x + rnd(-0.2, 0.2) * f.s,
        f.p.y + 0.2,
        f.p.z,
        rnd(-0.2, 0.2),
        rnd(1.0, 2.2),
        rnd(-0.2, 0.2),
        rnd(0.8, 1.6),
        0.07,
        0.03,
        _pc.set(0xffb060),
        1.4,
        0,
        { shape: 2, drag: 0.5, ly: fl },
      );
  }
  for (const s of BUBBLERS) {
    if (Math.hypot(s.p.x - px, s.p.z - pz) > 30 || hiddenSrc(s)) continue;
    if (R() < dt * 8) {
      const a = rnd(0, TAU),
        r = rnd(0, s.r);
      PS.a.spawn(
        s.p.x + Math.cos(a) * r,
        s.p.y,
        s.p.z + Math.sin(a) * r,
        0,
        rnd(0.2, 0.5),
        0,
        rnd(0.4, 0.9),
        0.1,
        0.18,
        s.c,
        0.9,
        0,
        { shape: 2, ly: s.ug ? 1 : 0 },
      );
    }
  }
  for (const s of SPARKLES) {
    if (Math.hypot(s.p.x - px, s.p.z - pz) > 50 || hiddenSrc(s)) continue;
    if (R() < dt * s.rate)
      PS.a.spawn(
        s.p.x + rnd(-s.r, s.r),
        s.p.y + rnd(-s.r, s.r) * 0.5,
        s.p.z + rnd(-s.r, s.r),
        rnd(-0.1, 0.1),
        rnd(0.05, 0.25),
        rnd(-0.1, 0.1),
        rnd(1.5, 3),
        0.12,
        0.0,
        s.c,
        1.2,
        0,
        { shape: 2, kind: 1, ly: s.ug ? 1 : 0 },
      );
  }
  if (!surf) return;
  // fountain
  if (Math.hypot(px, pz) < 45) {
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, TAU);
      PS.n.spawn(
        Math.cos(a) * 0.95,
        2.22,
        Math.sin(a) * 0.95,
        Math.cos(a) * rnd(0.45, 0.7),
        rnd(0.1, 0.4),
        Math.sin(a) * rnd(0.45, 0.7),
        0.75,
        0.09,
        0.05,
        _pc.set(0xd8ecf4),
        0.55,
        0.25,
        { grav: 9.8 },
      );
    }
    if (R() < 0.6)
      PS.n.spawn(
        rnd(-0.03, 0.03),
        3.1,
        rnd(-0.03, 0.03),
        rnd(-0.3, 0.3),
        rnd(1.5, 2.0),
        rnd(-0.3, 0.3),
        0.45,
        0.08,
        0.05,
        _pc.set(0xe0f0f8),
        0.6,
        0.2,
        { grav: 9.8 },
      );
  }
  // falling leaves
  PT.leaf += dt * 7;
  while (PT.leaf > 1) {
    PT.leaf--;
    const c = CANOPIES[Math.floor(R() * CANOPIES.length)];
    if (!c || c.pine || Math.abs(c.x - px) > 28 || Math.abs(c.z - pz) > 28)
      continue;
    PS.n.spawn(
      c.x + rnd(-c.r, c.r),
      c.y + rnd(-0.5, 0.5),
      c.z + rnd(-c.r, c.r),
      0.3,
      -rnd(0.35, 0.6),
      0.1,
      rnd(5, 8),
      0.16,
      0.16,
      _pc.set(c.c).multiplyScalar(rnd(0.75, 1.1)),
      1,
      0.9,
      { shape: 1, kind: 2, spin: rnd(-2, 2) },
    );
  }
  // fireflies
  if (NIGHT > 0.4) {
    PT.ff += dt * 14 * NIGHT;
    while (PT.ff > 1) {
      PT.ff--;
      const a = rnd(0, TAU),
        r = rnd(4, 26),
        x = px + Math.cos(a) * r,
        z = pz + Math.sin(a) * r;
      if (grassBlocked(x, z)) continue;
      PS.a.spawn(
        x,
        terrainH(x, z) + rnd(0.3, 1.6),
        z,
        0,
        0,
        0,
        rnd(5, 9),
        0.18,
        0.14,
        _pc.set(0xd8ff7a),
        1.2,
        0.4,
        { kind: 1, drag: 1.5 },
      );
    }
  }
  // dust kicked up by running feet (outdoors only)
  for (const c of PARTY) {
    if (c.speed > 4.6 && !CUT.b && R() < dt * 10)
      PS.n.spawn(
        c.x + rnd(-0.2, 0.2),
        c.y + 0.08,
        c.z + rnd(-0.2, 0.2),
        rnd(-0.3, 0.3),
        rnd(0.2, 0.5),
        rnd(-0.3, 0.3),
        rnd(0.6, 1.0),
        0.25,
        0.9,
        _pc.set(0xb8a07a),
        0.32,
        0,
        { drag: 2 },
      );
  }
  // sleeping guest
  const basil = CHARS.find((c) => c.id === "basil");
  if (
    basil &&
    basil.root.visible &&
    R() < dt * 0.8 &&
    Math.hypot(basil.x - px, basil.z - pz) < 14
  )
    PS.a.spawn(
      basil.x,
      basil.smoothY + 0.45,
      basil.z - 1.4,
      0.05,
      0.35,
      0,
      2.2,
      0.12,
      0.3,
      _pc.set(0xb8d0ff),
      0.8,
      0,
      { shape: 2 },
    );
}
