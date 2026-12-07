import {
  LAMPS,
  SITES,
  STONESETS,
  THORNS,
} from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { TIME } from "../registry/time-keys.js";
import { teleportParty } from "../systems/companions.js";
import { fixPartyY } from "../systems/party-ground.js";
import { UI } from "../registry/ui.js";
import type { RulesSavePosition } from "../state.js";
import { G, newGame, q, saveGame, setG } from "../state.js";
import { wait } from "../dialog/waits.js";
import { cutscene } from "../dialog/cutscene.js";
import { fadeIn, fadeOut } from "../dialog/fades.js";
import { BREAKABLES, MAGIC } from "../core/magic-config.js";
import { setFireLit } from "../magic/fire/index.js";
import { giveLantern } from "../magic/lantern.js";
import {
  breakIt,
  burnThorns,
  lightLamp,
  raiseStones,
} from "../magic/magic-world.js";
import { COMBAT } from "../registry/combat.js";
import { killEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { spawnBoss } from "../combat/boss-fight.js";
import type { StoryFire, StoryPoint } from "../story/types-and-helpers.js";
import { N } from "../story/types-and-helpers.js";
import { hideHat } from "../setup/collectibles.js";
import { dispelCryptWall, openSlab } from "../setup/barrow.js";
import { applyNPCState } from "../setup/npc-state.js";
import { STATE, STONE_ORDER } from "./shared.js";
import { HEART_TINT } from "../registry/memories.js";
import { sceneOpening } from "./act-one/arrival.js";
import { applyMorning } from "../finale/endings.js";

// ---- starting, continuing, travelling ------------------------------------------------------------------------------------------------
export function startGame(save: Record<string, unknown> | null): void {
  setG(save ? Object.assign(newGame(), save) : newGame());
  G.started = true;
  restoreWorld();
  UI.buildSpellbar();
  if (save) {
    const m: number = q("main");
    if (m >= 15 && !G.ending) G.q.main = 14; // the finale replays from the edge of the field
    if (m === 13 && !G.flags.bossDead) {
      G.flags.hollowAwake = true;
      spawnBoss();
    }
    const p: RulesSavePosition | null = G.pos;
    if (p && Number.isFinite(p.x)) {
      teleportParty(p.x, p.z, p.face ?? 0, p.y);
      fixPartyY();
    } else teleportParty(-3.6, -14.4, 0);
    TIME.h = G.ending ? 6.6 : (G.time ?? 17.3);
    UI.updateTracker();
    UI.showBanner("Emberwick", G.ending ? "The morning after" : "Harvest Eve");
  } else sceneOpening();
  UI.updateTracker();
}
function restoreWorld(): void {
  if (q("oven") === 1 && G.sparks.includes("mira")) G.q.oven = 2; // saves from before the oven had a hand-in step
  restoreMarks();
  restoreFlags();
  if (G.flags.stonesSolved) restoreSolvedStones();
  else resumeStonePuzzle();
  applyNPCState();
  if (q("main") >= 4 && !G.ending) {
    const th = N("thom");
    if (th && q("main") < 14) th.act = "shiver";
  }
  if (G.ending) applyMorning();
}
// fires, lamps, stones, thorns, breakables and hats as the save left them
function restoreMarks(): void {
  for (const f of KFIRES) {
    const lit = G.fires[f.id];
    if (lit !== undefined && f.lit !== lit) setFireLit(f, lit, true);
  }
  for (const l of LAMPS) if (G.lamps[l.id] && !l.lit) lightLamp(l, true);
  for (const s of STONESETS) if (G.stones[s.id] && !s.up) raiseStones(s, true);
  for (const tt of THORNS)
    if (G.thorns[tt.id] && !tt.burnt) burnThorns(tt, true);
  for (const b of BREAKABLES)
    if (G.flags["broke_" + b.id] && !b.broken) breakIt(b, true);
  for (const h of G.hats) hideHat(h);
}
function restoreFlags(): void {
  if (G.flags.slabOpen) openSlab(true);
  if (G.flags.cryptWall) dispelCryptWall(true);
  if (G.flags.lantern) giveLantern();
  if (G.items.heart) MAGIC.tint = HEART_TINT;
}
function restoreSolvedStones(): void {
  for (const s of SITES.circle.stones) setFireLit(s.fire, true, true);
  if (!G.flags.slabOpen) openSlab(true);
  if (q("main") === 7) G.q.main = 8;
}
// pick the puzzle up where it was left: the stones lit so far in the right order count, anything else starts over
function resumeStonePuzzle(): void {
  const byK: Record<number, StoryFire> = {};
  for (const s of SITES.circle.stones) byK[s.fire.puzzle ?? s.k] = s.fire;
  let k = 0;
  while (k < STONE_ORDER.length && byK[STONE_ORDER[k]!]?.lit) k++;
  if (SITES.circle.stones.filter((s) => s.fire.lit).length !== k) {
    for (const s of SITES.circle.stones) setFireLit(s.fire, false, true);
    k = 0;
  }
  STATE.stoneStep = k;
}
export async function fastTravel(f: StoryPoint): Promise<void> {
  await cutscene(
    "travel",
    async () => {
      await fadeOut(0.5);
      const a = Math.atan2(-f.x - 4, -f.z + 10),
        x = f.x + Math.sin(a) * 2.4,
        z = f.z + Math.cos(a) * 2.4;
      teleportParty(x, z, a);
      fixPartyY();
      for (const e of COMBAT.enemies)
        if (e.alive && !e.boss && Math.hypot(e.x - x, e.z - z) < 30)
          killEnemy(e, true);
      await wait(0.25);
      await fadeIn(0.6);
    },
    { noBars: true },
  );
  saveGame();
}
