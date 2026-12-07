import { PI, R, dampA, lerp, pick } from "../../core/shared.js";
import type { RegionKFire } from "../../core/kfires.js";
import { player } from "../../chars/population/placement.js";
import { PS, _pc } from "../../systems/particles.js";
import { UI } from "../../ui/compose.js";
import { G, HOOK, flag, learn, saveGame } from "../../state.js";
import type { RulesAction } from "../magic-types-config.js";
import { KIND_SPELL, MAGIC } from "../magic-types-config.js";
import { fireCol } from "./palette.js";
import { setFireLit } from "./lit.js";
import { _lp } from "../lantern.js";
import { playMemory } from "../reveal-and-memories.js";
import { AUDIO } from "../../audio/audio.js";

export function kindleAction(f: RegionKFire): RulesAction | null {
  if (!G.flags.lantern) return null;
  if (f.kind === "wisp" && !f.lit) return null;
  if (f.puzzle !== undefined && !G.flags.stonesOpen && !f.lit)
    return {
      verb: "Look at",
      label: f.label!,
      act: () =>
        UI.toast(
          "A stone brazier",
          "Cold, and old, and full of grey ash. You don\u2019t know what it\u2019s for. Yet.",
          "info",
          3,
        ),
    };
  if (f.lit) {
    if (f.kind === "wisp" && !G.flags.wispTaught)
      return {
        verb: "Watch",
        label: "the wisp",
        act: () =>
          UI.toast(
            "Wisp",
            "It bobs away from your lantern, curious and shy. Mother Hesk would know how to catch one.",
            "info",
          ),
      };
    return {
      verb: "Draw flame from",
      label: f.label || (f.kind === "wisp" ? "the wisp" : "the fire"),
      act: () => drawFlame(f),
    };
  }
  return {
    verb: "Kindle",
    label: f.label || "the fire",
    act: () => kindleFire(f),
  };
}
export function drawFlame(f: RegionKFire): void {
  if (MAGIC.drawing) return;
  if (f.locked && !flag(f.locked)) {
    const msg = lockedMessage(f.id);
    UI.toast("Not now", msg, "info");
    return;
  }
  const kindSpell = KIND_SPELL[f.kind];
  if (
    G.flame >= G.flameMax - 0.05 &&
    !(kindSpell && !G.spells[kindSpell]) &&
    !(f.memory && !G.seen["mem_" + f.memory])
  ) {
    UI.toast(
      "Your lantern is full",
      "It can\u2019t hold any more flame.",
      "info",
      2,
    );
    return;
  }
  MAGIC.drawing = { f, t: 0 };
  AUDIO.draw?.();
}
export function updateDrawing(dt: number): void {
  const d = MAGIC.drawing;
  if (!d) return;
  d.t += dt;
  const f = d.f;
  MAGIC.core!.getWorldPosition(_lp);
  for (let i = 0; i < 3; i++) {
    const u = R(),
      x = lerp(f.x, _lp.x, u),
      y = lerp(f.y + 0.3, _lp.y, u) + Math.sin(u * PI) * 0.5,
      z = lerp(f.z, _lp.z, u);
    PS.a.spawn(
      x,
      y,
      z,
      (_lp.x - f.x) * 0.6,
      0.2,
      (_lp.z - f.z) * 0.6,
      0.35,
      0.09,
      0.02,
      _pc.set(pick(fireCol(f.kind))),
      1.4,
      0,
      { shape: 2, ly: f.ug ? 1 : 0 },
    );
  }
  player.face = dampA(
    player.face,
    Math.atan2(f.x - player.x, f.z - player.z),
    10,
    dt,
  );
  if (d.t > 0.9) {
    MAGIC.drawing = null;
    G.flame = G.flameMax;
    MAGIC.tint = fireCol(f.kind)[1];
    const sp = KIND_SPELL[f.kind];
    const learned = !!(sp && !G.spells[sp] && f.teach !== false && learn(sp));
    for (const h of HOOK.fire) h("draw", f, learned ? sp : null);
    if (!learned)
      UI.toast(
        "Lantern filled",
        `${f.label ? f.label.charAt(0).toUpperCase() + f.label.slice(1) : "The fire"} fills your lantern.`,
        "flame",
        1.8,
      );
    if (f.memory && !G.seen["mem_" + f.memory]) playMemory(f);
    saveGame();
  }
}
export function kindleFire(f: RegionKFire): void {
  if (f.locked && !flag(f.locked)) {
    UI.toast("Not now", lockedMessage(f.id), "info");
    return;
  }
  if (G.flame < 1) {
    UI.toast(
      "Your lantern is cold",
      "Draw flame from a lit fire first.",
      "info",
    );
    AUDIO.fizzle?.();
    return;
  }
  G.flame -= 1;
  MAGIC.core!.getWorldPosition(_lp);
  for (let i = 0; i < 18; i++) {
    const u = i / 18;
    PS.a.spawn(
      lerp(_lp.x, f.x, u),
      lerp(_lp.y, f.y, u) + Math.sin(u * PI) * 0.6,
      lerp(_lp.z, f.z, u),
      0,
      0.3,
      0,
      0.5,
      0.1,
      0.02,
      _pc.set(0xffc060),
      1.4,
      0,
      { shape: 2 },
    );
  }
  setFireLit(f, true);
  for (const h of HOOK.fire) h("kindle", f);
  if (f.memory && !G.seen["mem_" + f.memory]) playMemory(f);
  saveGame();
}
const DEFAULT_LOCKED_MSG = () => "This flame is spoken for.";
export const LOCKED_MSG: Record<string, () => string> = {};
function lockedMessage(id: string): string {
  return (LOCKED_MSG[id] ?? DEFAULT_LOCKED_MSG)();
}
