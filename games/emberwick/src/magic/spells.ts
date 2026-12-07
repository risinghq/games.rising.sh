import { R, TAU, pick, rnd } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import { addEmitter, emitters } from "../core/emitters.js";
import { LAMPS, STONESETS, THORNS } from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { PARTY, player } from "../chars/population/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { UI } from "../ui/compose.js";
import { G, HOOK, flag } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import type { RulesWisp } from "./magic-types-config.js";
import { BREAKABLES, MAGIC, SPELLS } from "./magic-types-config.js";
import { setFireLit } from "./fire/index.js";
import { _lp } from "./lantern.js";
import { flash, ring } from "./effects.js";
import { breakIt, burnThorns, lightLamp, raiseStones } from "./magic-world.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { hurtEnemiesAround } from "../combat/enemy-core/enemy-damage.js";
import { AUDIO } from "../audio/audio.js";

// ---- spells --------------------------------------------------------------------------------------------------------------
function canCast(id: string): boolean {
  const S = SPELLS[id];
  if (!S) return false;
  return (
    !!G.spells[id] &&
    G.flame >= S.cost &&
    !((MAGIC.cd[id] ?? 0) > 0) &&
    !DLG.active &&
    !SCENE.active &&
    !MAGIC.drawing &&
    !COMBAT.down
  );
}
export function cast(id: string, tx?: number, tz?: number): boolean {
  const S = SPELLS[id];
  if (!S || !G.spells[id]) return false;
  if (!canCast(id)) {
    if (G.flame < S.cost) {
      UI.flash?.("flame");
      AUDIO.fizzle?.();
    }
    return false;
  }
  G.flame -= S.cost;
  MAGIC.cd[id] = S.cd;
  G.stats.casts++;
  player.castT = 0.45;
  if (id === "mend") castMend();
  else if (id === "flare") castFlare();
  else if (id === "reveal") castReveal();
  else if (id === "wisp") castWisp(tx, tz);
  for (const h of HOOK.spell) h("cast", id);
  return true;
}
function castMend(): void {
  AUDIO.mend?.();
  for (const c of PARTY) {
    c.warmth = Math.min(c.warmthMax ?? 10, (c.warmth ?? 10) + 6);
    if (c.down) {
      c.down = false;
      c.pose = "stand";
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd(0, TAU),
        r = rnd(0.2, 0.6);
      PS.a.spawn(
        c.x + Math.cos(a) * r,
        c.y + rnd(0.1, 1.2),
        c.z + Math.sin(a) * r,
        0,
        rnd(0.5, 1.2),
        0,
        rnd(0.8, 1.4),
        0.12,
        0.02,
        _pc.set(pick([0xffc060, 0xffe0a0, 0xff9a4a])),
        1.3,
        0,
        { shape: 2, kind: 1, ly: UG.zone ? 1 : 0 },
      );
    }
  }
  ring(player.x, player.y + 0.05, player.z, 0.5, 3.2, 0.7, 0xffb04a);
}
function castFlare(): void {
  AUDIO.flare?.();
  const x = player.x,
    z = player.z,
    y = player.y;
  ring(x, y + 0.08, z, 0.6, 6.2, 0.45, 0xfff0c0);
  flash(x, y + 1.2, z, 0xfff0d0, 26, 9, 0.35);
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, TAU),
      s = rnd(5, 11);
    PS.a.spawn(
      x,
      y + rnd(0.4, 1.2),
      z,
      Math.cos(a) * s,
      rnd(0.5, 2.5),
      Math.sin(a) * s,
      rnd(0.25, 0.5),
      0.12,
      0.03,
      _pc.set(pick([0xfff0c0, 0xffd080, 0xffffff])),
      1.6,
      0,
      { shape: 2, drag: 3, ly: UG.zone ? 1 : 0 },
    );
  }
  hurtEnemiesAround(x, z, 5.6, 3, 7);
  for (const t of THORNS)
    if (!t.burnt && Math.hypot(t.x - x, t.z - z) < 4.6 + t.w * 0.25)
      burnThorns(t);
  for (const b of BREAKABLES)
    if (
      !b.broken &&
      Math.hypot(b.x - x, b.z - z) < b.r + 3.2 &&
      Math.abs(b.y - y) < 3
    )
      breakIt(b);
}
function castReveal(): void {
  AUDIO.reveal?.();
  MAGIC.rev = { t: 0, x: player.x, z: player.z, y: player.y };
  ring(player.x, player.y + 0.08, player.z, 0.6, 14, 1.2, 0xbfe0ff);
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, TAU),
      r = rnd(1, 10);
    PS.a.spawn(
      player.x + Math.cos(a) * r,
      player.y + rnd(0.2, 2),
      player.z + Math.sin(a) * r,
      0,
      rnd(0.1, 0.3),
      0,
      rnd(1.5, 2.6),
      0.1,
      0.02,
      _pc.set(0xd8ecff),
      1.0,
      0,
      { shape: 2, kind: 1, ly: UG.zone ? 1 : 0 },
    );
  }
}
export function castWisp(tx?: number, tz?: number): void {
  AUDIO.wisp?.();
  MAGIC.core!.getWorldPosition(_lp);
  const x =
    typeof tx === "number" && Number.isFinite(tx)
      ? tx
      : player.x + Math.sin(player.face) * 9;
  const z =
    typeof tz === "number" && Number.isFinite(tz)
      ? tz
      : player.z + Math.cos(player.face) * 9;
  let targetX = x,
    targetZ = z;
  const dx = targetX - player.x,
    dz = targetZ - player.z,
    d = Math.hypot(dx, dz);
  if (d > 16) {
    targetX = player.x + (dx / d) * 16;
    targetZ = player.z + (dz / d) * 16;
  }
  const e = addEmitter(_lp.x, _lp.y, _lp.z, {
    color: 0x7affa8,
    int: 6,
    range: 9,
    flick: 0.1,
    glow: 0.9,
    prio: 6,
    ug: !!UG.zone,
    zone: UG.zone,
  });
  const w: RulesWisp = {
    x: _lp.x,
    y: _lp.y,
    z: _lp.z,
    tx: targetX,
    tz: targetZ,
    ty: groundAt(targetX, targetZ, player.y + 2).h + 1.6,
    life: 22,
    t: 0,
    arrived: false,
    e,
  };
  w.e.dynamic = true;
  MAGIC.wisps.push(w);
}
export function updateWisps(dt: number, _t: number): void {
  for (let i = MAGIC.wisps.length - 1; i >= 0; i--) {
    const w = MAGIC.wisps[i]!;
    w.t += dt;
    w.life -= dt;
    if (!w.arrived) {
      const dx = w.tx - w.x,
        dz = w.tz - w.z,
        dy = w.ty - w.y,
        d = Math.hypot(dx, dz, dy),
        st = Math.min(d, 11 * dt);
      w.x += (dx / (d || 1)) * st;
      w.y += (dy / (d || 1)) * st + Math.sin(w.t * 9) * 0.02;
      w.z += (dz / (d || 1)) * st;
      if (d < 0.2) {
        w.arrived = true;
        wispArrive(w);
      }
    } else {
      w.y = w.ty + Math.sin(w.t * 2.3) * 0.18;
      w.x = w.tx + Math.cos(w.t * 1.7) * 0.3;
      w.z = w.tz + Math.sin(w.t * 1.3) * 0.3;
    }
    w.e.p.set(w.x, w.y, w.z);
    w.e.int = Math.min(1, w.life / 2) * 6;
    if (R() < dt * 30)
      PS.a.spawn(
        w.x + rnd(-0.1, 0.1),
        w.y,
        w.z + rnd(-0.1, 0.1),
        rnd(-0.2, 0.2),
        rnd(-0.1, 0.3),
        rnd(-0.2, 0.2),
        rnd(0.4, 0.9),
        0.22,
        0.02,
        _pc.set(pick([0x7affa8, 0xd0ffe0, 0x4ae880])),
        1.4,
        0,
        { shape: 2, ly: UG.zone ? 1 : 0 },
      );
    if (w.life <= 0) {
      w.e.int = 0;
      w.e.on = 0;
      emitters.splice(emitters.indexOf(w.e), 1);
      MAGIC.wisps.splice(i, 1);
    }
  }
}
function wispArrive(w: RulesWisp): void {
  for (const l of LAMPS)
    if (!l.lit && Math.hypot(l.x - w.tx, l.z - w.tz) < 3.6) lightLamp(l);
  for (const s of STONESETS)
    if (!s.up && s.pts.some((p) => Math.hypot(p[0] - w.tx, p[1] - w.tz) < 4.5))
      raiseStones(s);
  for (const f of KFIRES)
    if (
      !f.lit &&
      f.kind !== "wisp" &&
      Math.hypot(f.x - w.tx, f.z - w.tz) < 2.2 &&
      !(f.locked && !flag(f.locked))
    ) {
      setFireLit(f, true);
      for (const h of HOOK.fire) h("kindle", f);
    }
  for (const h of HOOK.spell) h("wisp", w);
}
