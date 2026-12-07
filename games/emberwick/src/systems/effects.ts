// ---- ambient particle sources ------------------------------------------------------------------------
import { R, TAU, pick, rnd } from "../core/shared.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { BUBBLERS, FIRES, SMOKES, SPARKLES } from "../props/context.js";
import type { Building } from "../core/geometry/building-state.js";
import { CANOPIES } from "../registry/scene.js";
import { grassBlocked } from "../world/grass-rules.js";
import { UG } from "../under/state.js";
import { CHARS } from "../chars/models/parts.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../registry/placement.js";
import { PS, _pc } from "./particles.js";
import { NIGHT } from "./lighting/light-pool.js";
import { CUT } from "./cutaway.js";
import { ugEffects } from "./underground.js";
import { CAM } from "../registry/cam.js";
import { EDITOR } from "../registry/editor.js";

const PT = { leaf: 0, ff: 0 };
function hiddenSrc(s: { ug?: boolean; b?: Building | null; f?: number }) {
  if (s.ug) return !UG.ugShown;
  if (UG.surfHidden || UG.dir > 0) return true;
  return CUT.enabled && s.b && CUT.b === s.b && s.f! > CUT.f;
}

/** Where ambient effects gather: the editor camera's target, or the player. */
type Eye = { x: number; z: number };

/**
 * One frame of ambient particles. The stages run in a fixed order: each draws
 * from the shared `R()` stream, so reordering them changes every later draw.
 */
export function updateEffects(dt: number, t: number) {
  const eye: Eye = EDITOR.active
    ? { x: CAM.tgt.x, z: CAM.tgt.z }
    : { x: player.x, z: player.z };
  const surf = !UG.surfHidden && UG.dir <= 0;
  ugEffects(dt, t);
  if (surf) for (const s of SMOKES) smoke(s, dt, eye);
  for (const f of FIRES) fire(f, dt, eye);
  for (const s of BUBBLERS) bubbler(s, dt, eye);
  for (const s of SPARKLES) sparkle(s, dt, eye);
  if (!surf) return;
  if (Math.hypot(eye.x, eye.z) < 45) fountain();
  leaves(dt, eye);
  if (NIGHT > 0.4) fireflies(dt, eye);
  for (const c of PARTY) runDust(c, dt);
  sleeperZs(dt, eye);
}

/** A chimney's puffs, while its hearth burns. */
function smoke(s: (typeof SMOKES)[number], dt: number, eye: Eye) {
  if (Math.abs(s.p.x - eye.x) > 60 || Math.abs(s.p.z - eye.z) > 60) return;
  if (s.when && !s.when()) return; // a chimney over a cold hearth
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

/** A lit fire's flame licks and the sparks it throws (a forge throws more). */
function fire(f: (typeof FIRES)[number], dt: number, eye: Eye) {
  if (f.kf && (!f.kf.lit || f.kf.kind === "ghost" || f.kf.kind === "wisp"))
    return;
  if (
    Math.abs(f.p.x - eye.x) > 40 ||
    Math.abs(f.p.z - eye.z) > 40 ||
    hiddenSrc(f)
  )
    return;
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

/** A cauldron's bubbles, anywhere on its surface. */
function bubbler(s: (typeof BUBBLERS)[number], dt: number, eye: Eye) {
  if (Math.hypot(s.p.x - eye.x, s.p.z - eye.z) > 30 || hiddenSrc(s)) return;
  if (R() >= dt * 8) return;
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

/** A magic source's drifting glints. */
function sparkle(s: (typeof SPARKLES)[number], dt: number, eye: Eye) {
  if (Math.hypot(s.p.x - eye.x, s.p.z - eye.z) > 50 || hiddenSrc(s)) return;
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

/** The square's fountain: a ring of falling drops and, now and then, a spurt from the top. */
function fountain() {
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

/** Leaves falling from a random broadleaf canopy near the eye, about seven a second. */
function leaves(dt: number, eye: Eye) {
  PT.leaf += dt * 7;
  while (PT.leaf > 1) {
    PT.leaf--;
    const c = CANOPIES[Math.floor(R() * CANOPIES.length)];
    if (
      !c ||
      c.pine ||
      Math.abs(c.x - eye.x) > 28 ||
      Math.abs(c.z - eye.z) > 28
    )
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
}

/** Fireflies over open ground around the eye, more as the night deepens. */
function fireflies(dt: number, eye: Eye) {
  PT.ff += dt * 14 * NIGHT;
  while (PT.ff > 1) {
    PT.ff--;
    const a = rnd(0, TAU),
      r = rnd(4, 26),
      x = eye.x + Math.cos(a) * r,
      z = eye.z + Math.sin(a) * r;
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

/** Dust kicked up by a running party member (outdoors only). */
function runDust(c: Character, dt: number) {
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

/** The sleeping guest's Zs. */
function sleeperZs(dt: number, eye: Eye) {
  const basil = CHARS.find((c) => c.id === "basil");
  if (
    basil &&
    basil.root.visible &&
    R() < dt * 0.8 &&
    Math.hypot(basil.x - eye.x, basil.z - eye.z) < 14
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
