// The weigh-off and Halloween view (design §8, §9). Reads s.weighoff / s.winter and the giant's visible fields (never the
// hidden weight: sizes come from published estimates), and takes its timing from the UI's fx events:
//   weighoff/beat { k, n, grade }      a HEAVE beat: she lifts a notch toward the scale (a wobble shakes her)
//   weighoff/readout { text, label? }  the scale's live canvas mirrors the DOM digits
//   weighoff/reveal { phase: 'read'|'count'|'lock'|'done', heavy?, light?, exhibition? }   Marlene thickens, then the sun
//                                      breaks through to golden hour (heavy) or the fog rolls in (light)
//   weighoff/eyes { k, on, caught? }   the Night Watch: glowing eyes come and go; caught ones scamper off in a flash
//   winter/carve { canvas }            the carving mask (R = shave glow, G = punch blaze) projected onto her front
//   winter/treat { group }             (sim) a trick-or-treat group gets candy and hops
// Draws: rivals' giants on pallets with placards and their growers, the raccoons' disguise of the year, your entries
// (lifted onto the scale, inspected by flashlight, weighed), the ring of neighbours, the Mayor and the judges, Night Watch
// eyes and raccoon footprints, scripted orthographic push-ins, and on Halloween her carved face glowing by the barn door
// while trick-or-treaters in sheets walk up for candy. Everything here is built lazily and hidden outside its phases.
import { disposeTree } from "../kit.js";
import type { State } from "../../sim/types.js";
import type { FxEvent, Kit } from "../types.js";
import type { WeighoffStep } from "../../sim/state.js";
import { createContext } from "./context.js";
import type { Part } from "./context.js";
import { createShots } from "./shots.js";
import { createFruitFactory } from "./fruit.js";
import { createLift } from "./lift.js";
import { createYourEntries } from "./entries.js";
import { createRivals } from "./rivals.js";
import { createOfficials } from "./officials.js";
import { createCrowdView } from "./crowd.js";
import { createInspection } from "./inspection.js";
import { createNight } from "./night.js";
import { createPorch } from "./porch.js";
import { createTrickOrTreat } from "./trick-or-treat.js";
import { createReveal } from "./reveal.js";
import { LIT_HOLD, READOUT_LABEL } from "./constants.js";

const FOOTPRINT_STEPS = ["dawn", "arrive", "welcome"];

export default function createWeighoffView(K: Kit) {
  const ctx = createContext(K);
  const shot = createShots(K);
  const fruit = createFruitFactory(ctx);
  const lift = createLift(ctx);
  const yours = createYourEntries(ctx, fruit, lift);
  const rivals = createRivals(ctx);
  const officials = createOfficials(ctx);
  const crowd = createCrowdView(ctx);
  const inspection = createInspection(ctx);
  const night = createNight(ctx);
  const porch = createPorch(ctx, fruit);
  const treats = createTrickOrTreat(ctx);
  const reveal = createReveal(K, shot, (seconds) => crowd.cheer(seconds));
  const parts: Part[] = [
    yours,
    porch,
    rivals,
    officials,
    crowd,
    lift,
    inspection,
    night,
    treats,
  ];

  const hideAll = () => {
    for (const p of parts) p.hide();
  };
  hideAll();

  let lastKey = "",
    stepT = 0,
    litT = 0,
    readoutYear = 0;
  let lastState: State | null = null;

  function onStep(year: number, k: WeighoffStep["k"]) {
    stepT = 0;
    lift.onStep(k);
    if (k === "eve" && year === 1) night.startGlint();
    if (k === "inspect") inspection.begin();
    if (k !== "watch") night.clearEyes();
    if (k === "weigh") K.world?.readout?.paint("0000", READOUT_LABEL);
    if (k !== "dawn") {
      shot(k, k === "inspect" ? 1400 : 900);
      return;
    }
    // the swoop: from the whole farm down to the scale as the trucks roll in
    K.cam?.home?.(0);
    setTimeout(() => shot("dawn", 1800), 60);
    yours.newDay();
    rivals.resetPositions();
    lift.lifted.clear();
  }

  function syncWeighoff(s: State, dt: number, t: number) {
    const wo = s.weighoff,
      st = wo.steps[wo.i],
      k = st?.k,
      key = `${wo.year}|${wo.i}`;
    if (!st || !k) return;
    if (key !== lastKey) {
      const fresh = lastKey === "" || !lastKey.startsWith(`${wo.year}|`);
      onStep(wo.year, k);
      // a load mid-weigh-off: whoever was already lifted is on their pallet, not back at the lift
      if (fresh)
        for (const x of wo.steps.slice(0, wo.i))
          if (x.k === "lift" && x.done) lift.lifted.add(x.id);
    }
    lastKey = key;
    stepT += dt;
    const day = k !== "eve" && k !== "watch";
    rivals.sync(wo, st, day, dt, t, stepT);
    yours.sync(s, st, dt, t);
    officials.sync(st, dt, stepT, lift.state.hop);
    crowd.sync(s, st, dt, t, yours.fruits);
    lift.sync(s, st, dt, stepT, yours.fruits);
    inspection.sync(st, dt, t);
    night.sync(k, dt);
    night.syncPrints(
      day && (wo.year === 1 || !!wo.heist) && FOOTPRINT_STEPS.includes(k),
    );
    reveal.settle(k);
  }

  function syncHalloween(s: State, dt: number, t: number) {
    const w = s.winter,
      key = `hw|${s.clock.year}|${w.stage}`;
    if (key !== lastKey) {
      stepT = 0;
      // just carved: push in on her lit face, then pull back for the trick-or-treaters (who wait for the pull-back)
      const lit =
        w.stage === "treats" &&
        w.carved &&
        lastKey.startsWith("hw|") &&
        lastKey.endsWith("|carve");
      if (lit) {
        shot("lit", 1300);
        litT = LIT_HOLD;
        treats.restart(-LIT_HOLD);
      } else if (w.stage) shot(w.stage, 1100);
      if (w.stage === "treats" && !lit) treats.restart(0);
    }
    if (litT > 0 && (litT -= dt) <= 0) shot("treats", 1500);
    lastKey = key;
    stepT += dt;
    porch.sync(s, dt, t);
    treats.sync(w.stage === "treats", dt, t);
  }

  const reset = () => {
    hideAll();
    lastKey = "";
    rivals.forgetField();
    reveal.clear();
  };

  function sync(s: State | null, dt: number, t: number) {
    // a different game (Continue from the title, which drew the same save as its backdrop; a new farm): start over,
    // so the camera frames the step again and nothing of the old one lingers
    if (s !== lastState) {
      lastState = s;
      if (lastKey) reset();
    }
    const phase = s?.clock?.phase;
    if (phase !== "weighoff" && phase !== "halloween") {
      if (lastKey) reset();
      if (phase === "grow" && s && readoutYear !== s.clock.year) {
        readoutYear = s.clock.year;
        K.world?.readout?.paint("0000", READOUT_LABEL);
      }
      return;
    }
    if (!s) return;
    if (phase === "weighoff") {
      if (lastKey.startsWith("hw|")) hideAll();
      porch.hide();
      syncWeighoff(s, dt, t);
    } else {
      if (!lastKey.startsWith("hw|")) hideAll();
      syncHalloween(s, dt, t);
    }
  }

  function fxEvent(ev: FxEvent) {
    switch (ev.type) {
      case "weighoff/beat":
        lift.beat(ev);
        crowd.cheer(0.45);
        if (ev.grade === "wobble") yours.shake(1);
        yours.kickUpDust();
        break;
      case "weighoff/heaved":
        lift.heaved();
        if (ev.crack) yours.shake(1.6);
        break;
      case "weighoff/readout":
        K.world?.readout?.paint(
          String(ev.text ?? "0000"),
          ev.label || READOUT_LABEL,
        );
        break;
      case "weighoff/reveal":
        reveal.phase(ev);
        break;
      case "weighoff/eyes":
        night.onEyes(ev);
        break;
      case "winter/carve":
        porch.paintCarve(ev.canvas);
        break;
      case "winter/treat":
        treats.treat(ev.group | 0);
        break;
    }
  }

  return {
    sync,
    fx: fxEvent,
    root: ctx.root,
    dispose() {
      hideAll();
      K.scene.remove(ctx.root);
      disposeTree(ctx.root);
      for (const p of parts) p.dispose?.();
    },
  };
}
