import { V3, rnd } from "../../core/shared.js";
import { UG } from "../../under/state.js";
import { player } from "../../chars/population/placement.js";
import { PS, _pc } from "../particles.js";
import { CAM } from "../camera.js";
import { INPUT, marker, screenToGround } from "./state.js";
import { pickAt } from "./pick.js";
import { PV } from "../player.js";
import { UI } from "../../ui/compose.js";
import { G } from "../../state.js";
import { DLG, dlgAdvance } from "../../dialog/dialogue.js";
import { SCENE } from "../../dialog/scene.js";
import { SPELLS, SPELL_ORDER } from "../../magic/magic-types-config.js";
import { cast } from "../../magic/spells.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";
import { AUDIO } from "../../audio/audio.js";

const MARKER_OPACITY = 0.9;
const MARKER_START_SCALE = 1.4;
// The wisp flies to the cursor when the mouse moved this recently and is this far away.
const WISP_AIM_FRESH_MS = 6000;
const WISP_AIM_MIN_DISTANCE = 1.5;
const SPELL_SOURCE_NAME: Record<string, string> = {
  hearth: "a hearth",
  forge: "a forge",
  candle: "old candles",
  wisp: "a wisp",
};

const DASH_MIN_SPEED = 0.6;
const DASH_DURATION = 0.2;
const DASH_COOLDOWN = 0.7;
const DASH_INVULNERABLE = 0.32;
const DASH_PUFF_COUNT = 10;

// A left click: advance dialogue, interact with what is picked, or walk to the ground point.
export function clickAt(cx: number, cy: number) {
  if (CAM.intro || UI.paused) return;
  if (DLG.active) {
    dlgAdvance();
    return;
  }
  if (SCENE.active || COMBAT.down) return;
  const picked = pickAt(cx, cy);
  if (picked) {
    if (Math.hypot(picked.x - player.x, picked.z - player.z) < picked.reach) {
      picked.act();
      return;
    }
    INPUT.goal = picked;
    INPUT.target = new V3(picked.x, player.y, picked.z);
    return;
  }
  const ground = screenToGround(cx, cy, player.y + 0.02);
  if (ground) {
    INPUT.target = ground;
    INPUT.goal = null;
    marker.position.copy(ground);
    marker.material.opacity = MARKER_OPACITY;
    marker.scale.setScalar(MARKER_START_SCALE);
  }
}

// Spell slot `slot` (1-based). A wisp cast with no explicit target follows a recent cursor.
export function castSpellKey(slot: number, tx?: number, tz?: number) {
  const id = SPELL_ORDER[slot - 1];
  const spell = id ? SPELLS[id] : undefined;
  if (!id || !spell || CAM.intro || UI.paused) return;
  if (!G.spells[id]) {
    if (G.flags.lantern) {
      UI.toast(
        "Not yet",
        `Your lantern hasn’t learned this. Draw from ${SPELL_SOURCE_NAME[spell.kind]}.`,
        "info",
        2.5,
      );
    }
    return;
  }
  if (
    id === "wisp" &&
    tx === undefined &&
    performance.now() - INPUT.mT < WISP_AIM_FRESH_MS
  ) {
    const p = screenToGround(INPUT.mx, INPUT.my, player.y);
    if (
      p &&
      Math.hypot(p.x - player.x, p.z - player.z) > WISP_AIM_MIN_DISTANCE
    ) {
      tx = p.x;
      tz = p.z;
    }
  }
  cast(id, tx, tz);
}

// A short burst along the current heading, or straight ahead when standing still.
export function dash() {
  if (
    DLG.active ||
    SCENE.active ||
    COMBAT.down ||
    PV.dashCd > 0 ||
    UI.paused ||
    CAM.intro
  )
    return;
  let dx = PV.vx;
  let dz = PV.vz;
  let len = Math.hypot(dx, dz);
  if (len < DASH_MIN_SPEED) {
    dx = Math.sin(player.face);
    dz = Math.cos(player.face);
    len = 1;
  }
  PV.dashDir = [dx / len, dz / len];
  PV.dashT = DASH_DURATION;
  PV.dashCd = DASH_COOLDOWN;
  PV.iframes = DASH_INVULNERABLE;
  INPUT.target = null;
  INPUT.goal = null;
  AUDIO.dash?.();
  spawnDashDust(dx, dz, len);
}

function spawnDashDust(dx: number, dz: number, len: number) {
  const dustColor = UG.zone ? 0x8a7a68 : 0xb8a07a;
  for (let i = 0; i < DASH_PUFF_COUNT; i++) {
    PS.n.spawn(
      player.x + rnd(-0.2, 0.2),
      player.y + 0.1,
      player.z + rnd(-0.2, 0.2),
      (-dx / len) * rnd(0.5, 2),
      rnd(0.2, 0.6),
      (-dz / len) * rnd(0.5, 2),
      rnd(0.4, 0.7),
      0.25,
      0.7,
      _pc.set(dustColor),
      0.35,
      0,
      { drag: 2, ly: UG.zone ? 1 : 0 },
    );
  }
}
