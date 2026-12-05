// ============================================================================
//  GAME STATE — flags, quests, the lantern's contents, world changes, saving,
//  and the story clock (time only moves within the window the story allows)
// ============================================================================
import { UG } from "./under/state.js";
import { PARTY, player } from "./chars/population/placement.js";
import { TIME } from "./systems/lighting/time_keys.js";
import { CUT } from "./systems/cutaway.js";
import { CAM } from "./systems/camera.js";
import { UI } from "./ui/compose.js";
import { SCENE } from "./dialog/scene.js";
import { QUESTS } from "./story/quests/book.js";

export interface RulesSavePosition {
  x: number;
  y: number;
  z: number;
  face: number;
}
type RulesFlagValue = boolean | number | string;
interface RulesGameState {
  v: 2;
  flags: Record<string, RulesFlagValue>;
  q: Record<string, number>;
  track: string;
  spells: Record<string, boolean>;
  flame: number;
  flameMax: number;
  sparks: string[];
  hats: string[];
  glass: string[];
  fires: Record<string, boolean>;
  lamps: Record<string, boolean>;
  thorns: Record<string, boolean>;
  stones: Record<string, boolean>;
  travel: string[];
  time: number;
  pos: RulesSavePosition | null;
  warmth: Record<string, number>;
  items: Record<string, boolean>;
  stats: { gloam: number; faints: number; play: number; casts: number };
  ending?: string | null;
  seen: Record<string, boolean>;
  started?: boolean;
  carry?: string | null;
}
interface RulesQuestStage {
  short?: string;
  done?: boolean;
}
interface RulesQuest {
  side?: boolean;
  title: string;
  stages: RulesQuestStage[];
}
interface RulesQuestOptions {
  quiet?: boolean;
}
type RulesHook<T extends unknown[] = [string, unknown, unknown?]> = (
  ...args: T
) => void;
interface RulesHooks {
  quest: RulesHook<[string, number, number]>[];
  fire: ((event: string, value: unknown, learned?: string | null) => void)[];
  spell: ((event: string, value?: unknown) => void)[];
  spark: ((id: string) => void)[];
}

export const SAVE_KEY: string = "emberwick.save.v2";
export function newGame(): RulesGameState {
  return {
    v: 2,
    flags: {},
    q: { main: 0 },
    track: "main",
    spells: {},
    flame: 0,
    flameMax: 8,
    sparks: [],
    hats: [],
    glass: [],
    fires: {},
    lamps: {},
    thorns: {},
    stones: {},
    travel: [],
    time: 17.3,
    pos: null,
    warmth: { player: 10, brakka: 10, elowen: 10 },
    items: {},
    stats: { gloam: 0, faints: 0, play: 0, casts: 0 },
    ending: null,
    seen: {},
  };
}
export let G: RulesGameState = newGame();
export const flag = (k: string): boolean => !!G.flags[k];
export function setFlag(k: string, v: RulesFlagValue = true): void {
  G.flags[k] = v;
}
export const q = (id: string): number => G.q[id] ?? -1;
export const HOOK: RulesHooks = { quest: [], fire: [], spell: [], spark: [] }; // story listeners
export function qSet(
  id: string,
  stage: number,
  o: RulesQuestOptions = {},
): void {
  const prev = q(id);
  if (prev === stage) return;
  G.q[id] = stage;
  const Q: RulesQuest | undefined = QUESTS[id];
  if (Q && !o.quiet) {
    const st: RulesQuestStage | undefined = Q.stages[stage];
    if (prev < 0)
      UI.toast(Q.side ? "New errand" : "New quest", Q.title, "quest");
    else if (st && st.done)
      UI.toast(Q.side ? "Errand complete" : "Quest complete", Q.title, "done");
    else
      UI.toast("Journal updated", st ? st.short || Q.title : Q.title, "quest");
    if (st?.done && G.track === id) G.track = "main";
  }
  for (const h of HOOK.quest) h(id, stage, prev);
  UI.updateTracker?.();
  saveGame();
}
export function giveSpark(id: string, who: string): void {
  if (G.sparks.includes(id)) return;
  G.sparks.push(id);
  UI.toast(
    `Heartspark ${G.sparks.length}/${SPARK_TOTAL}`,
    `From ${who}, freely given. It glows in your lantern.`,
    "spark",
  );
  for (const h of HOOK.spark) h(id);
  saveGame();
}
export const SPARK_TOTAL: number = 10;
export function learn(spell: string): boolean {
  if (G.spells[spell]) return false;
  G.spells[spell] = true;
  for (const h of HOOK.spell) h(spell);
  UI.buildSpellbar?.();
  saveGame();
  return true;
}

// ---- saving -------------------------------------------------------------------------------------------
let _saveT: number = 0;
let _saveTimer: ReturnType<typeof setTimeout> | undefined;
export function saveGame(force = false): void {
  // nothing is written while the finale plays out: a reload replays it from the edge of the Long Field
  if (!G.started || (q("main") >= 15 && !G.ending)) return;
  // nor halfway through a scene: a reload picks the story up from just before it, and it plays again
  if (SCENE.active) return;
  if (!force && performance.now() - _saveT < 800) {
    if (_saveTimer) clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => saveGame(true), 900);
    return;
  }
  _saveT = performance.now();
  try {
    if (player && !UG.zone && !CUT.b && !SCENE.active)
      G.pos = {
        x: +player.x.toFixed(2),
        y: +player.y.toFixed(2),
        z: +player.z.toFixed(2),
        face: +player.face.toFixed(2),
      };
    else if (player && !SCENE.active)
      G.pos = {
        x: +player.x.toFixed(2),
        y: +player.y.toFixed(2),
        z: +player.z.toFixed(2),
        face: +player.face.toFixed(2),
      };
    G.time = TIME.h;
    for (const c of PARTY) G.warmth[c.id] = Math.round(c.warmth ?? 10);
    localStorage.setItem(SAVE_KEY, JSON.stringify(G));
  } catch (e: unknown) {
    /* Storage may be unavailable in private mode or when full. */
  }
}
export function readSave(): RulesGameState | null {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return null;
    const d: unknown = JSON.parse(s);
    return typeof d === "object" && d !== null && "v" in d && d.v === 2
      ? (d as RulesGameState)
      : null;
  } catch (e: unknown) {
    return null;
  }
}
export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY + ".field");
  } catch (e: unknown) {}
}
// a checkpoint taken as the finale begins, so an ending can be chosen again
export function saveFieldCheckpoint(): void {
  saveGame(true);
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (s) localStorage.setItem(SAVE_KEY + ".field", s);
  } catch (e: unknown) {}
}
export function hasFieldCheckpoint(): boolean {
  try {
    return !!localStorage.getItem(SAVE_KEY + ".field");
  } catch (e: unknown) {
    return false;
  }
}
export function loadFieldCheckpoint(): void {
  try {
    const s = localStorage.getItem(SAVE_KEY + ".field");
    if (s) localStorage.setItem(SAVE_KEY, s);
  } catch (e: unknown) {}
  G.started = false; // so nothing overwrites it on the way out
  location.reload();
}

// ---- the story clock -------------------------------------------------------------------------------------
// [from, to] hours for each stretch of the main quest; the clock creeps within it and waits at the end
export const CLOCK = { rate: 1 / 150, frozen: false };
function clockWindow(): [number, number] {
  const m = q("main");
  if (G.ending) return [6.4, 7.6];
  if (m < 1) return [17.3, 17.75];
  if (m < 6) return [17.75, 19.0];
  if (m < 12) return [19.6, 21.4];
  if (m < 15) return [21.4, 23.2];
  return [23.62, 23.995];
}
export function updateClock(dt: number): void {
  if (CAM.intro || TIME.paused || CLOCK.frozen || !G.started) return;
  const [a, b] = clockWindow();
  let h = TIME.h;
  if (h < 5) h += 24;
  if (h < a - 0.01) h = Math.min(a, h + dt * 0.5); // the story moved on: night falls quickly
  else h = Math.min(b, h + dt * CLOCK.rate);
  TIME.h = h % 24;
}

export function setG(value: typeof G): void {
  G = value;
}
