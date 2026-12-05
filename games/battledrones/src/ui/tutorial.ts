import type { World } from "../sim/types";
import { hasBuilding } from "../sim/world";
import { PLAYER, isArmyUnit } from "../core/controller";
import { HINTS, HintQueue } from "../core/hints";

const TUTORIAL_KEY = "battledrones.tutorial";
const DONE = 99;

export interface Tutorial {
  /** Every one-time hint is paced through this queue (src/core/hints.ts). */
  hints: HintQueue;
  /** Offer the tutorial's next stage to the queue once its moment comes. */
  tick(): void;
}

/** The first-run tutorial; it stays quiet for spectators, ops briefings and anyone who finished it. */
export function createTutorial(
  w: World,
  matchSeconds: () => number,
  quiet: boolean,
): Tutorial {
  let stage = DONE;
  try {
    stage = localStorage.getItem(TUTORIAL_KEY) === "done" ? DONE : 0;
  } catch {
    /* storage blocked: skip the hints */
  }
  if (quiet) stage = DONE;
  const hints = new HintQueue();
  const mine = (kind: Parameters<typeof hasBuilding>[2]) =>
    hasBuilding(w, PLAYER, kind);
  const hasFactory = () => mine("fab-plant") || mine("airpad");
  const armySize = () => [...w.units.values()].filter(isArmyUnit).length;
  /** Move the tutorial on to stage `next`; at DONE it's done for good. */
  function advance(next: number): void {
    stage = next;
    if (next < DONE) return;
    try {
      localStorage.setItem(TUTORIAL_KEY, "done");
    } catch {
      /* ignore */
    }
  }
  /** The tutorial's next stage, offered to the queue once its moment comes; the stage moves on when it is shown. */
  function tick(): void {
    if (stage >= DONE || hints.has(`tut-${stage}`)) return;
    const offered = stage;
    const secs = matchSeconds();
    let msg: string | null = null;
    let next = offered;
    let still = () => true;
    if (offered === 0 && secs > 4) {
      // quick-start openers hand out a factory (and maybe an army) up front
      const factory = hasFactory();
      const army = armySize() > 0;
      still = () => hasFactory() === factory && armySize() > 0 === army;
      if (factory) {
        msg = army
          ? "Your harvesters mine on their own. Tap a unit (or ⚔ Select army), then tap the map to send it."
          : "Your harvesters mine on their own. Train tanks in Vehicles, then tap a unit and tap the map to send it.";
        next = 2;
      } else {
        msg =
          "Your harvester mines scrap by itself. Open Base and tap Fab to build a factory.";
        next = 1;
      }
    } else if (offered === 1 && mine("fab-plant")) {
      msg = "Train tanks in Vehicles. Tap a unit, then tap the map to send it.";
      next = 2;
    } else if (offered === 2 && armySize() >= 3 && secs > 30) {
      msg =
        "Long-press any build button to see what it counters. ⚔ Select army grabs everyone.";
      next = 3;
    } else if (offered === 3 && secs > 150) {
      // (one already stands: nothing left to teach)
      if (mine("tech-lab")) return advance(DONE);
      msg =
        "Build a Tech Lab to unlock Mastodons, Lancers, Mortars, Hornets and Snipers.";
      still = () => !mine("tech-lab");
      next = DONE;
    }
    if (!msg) return;
    hints.offer({
      id: `tut-${offered}`,
      msg,
      priority: HINTS.priority.tutorial,
      ttlS: 600,
      valid: () => stage === offered && still(),
      onShow: () => advance(next),
    });
  }
  return { hints, tick };
}
