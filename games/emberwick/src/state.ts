// ============================================================================
//  GAME STATE — flags, quests, the lantern's contents, world changes, saving,
//  and the story clock (time only moves within the window the story allows)
// ============================================================================
import { readItem, readJson, removeItem, writeItem } from "@rising/storage-kit";
import { PARTY, player } from "./registry/placement.js";
import { TIME } from "./registry/time-keys.js";
import { CAM } from "./registry/cam.js";
import { UI } from "./registry/ui.js";
import { SCENE } from "./registry/cutscene.js";
import { QUESTS } from "./registry/quests.js";

export interface RulesSavePosition {
  x: number;
  y: number;
  z: number;
  face: number;
}
type RulesFlagValue = boolean | number | string;
export interface RulesGameState {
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

export const SAVE_KEY = "emberwick.save.v2";
const FIELD_KEY = SAVE_KEY + ".field";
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
export const SPARK_TOTAL = 10;
export function learn(spell: string): boolean {
  if (G.spells[spell]) return false;
  G.spells[spell] = true;
  for (const h of HOOK.spell) h(spell);
  UI.buildSpellbar?.();
  saveGame();
  return true;
}

// ---- saving -------------------------------------------------------------------------------------------
let _saveT = 0;
let _saveTimer: ReturnType<typeof setTimeout> | undefined;
let afterSave: ((g: RulesGameState) => void) | null = null;
/** Runs after each save is written, for whatever shares the story beyond this device. */
export function onSaved(fn: (g: RulesGameState) => void): void {
  afterSave = fn;
}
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
    if (player && !SCENE.active)
      G.pos = {
        x: +player.x.toFixed(2),
        y: +player.y.toFixed(2),
        z: +player.z.toFixed(2),
        face: +player.face.toFixed(2),
      };
    G.time = TIME.h;
    for (const c of PARTY) G.warmth[c.id] = Math.round(c.warmth ?? 10);
    writeItem(SAVE_KEY, JSON.stringify(G));
    afterSave?.(G);
  } catch {
    /* G could not be serialised. */
  }
}
export function readSave(): RulesGameState | null {
  const d = readJson<unknown>(SAVE_KEY, null);
  return typeof d === "object" && d !== null && "v" in d && d.v === 2
    ? (d as RulesGameState)
    : null;
}
export function clearSave(): void {
  removeItem(SAVE_KEY);
  removeItem(FIELD_KEY);
}
// a checkpoint taken as the finale begins, so an ending can be chosen again
export function saveFieldCheckpoint(): void {
  saveGame(true);
  const s = readItem(SAVE_KEY);
  if (s) writeItem(FIELD_KEY, s);
}
export function hasFieldCheckpoint(): boolean {
  return !!readItem(FIELD_KEY);
}
export function loadFieldCheckpoint(): void {
  const s = readItem(FIELD_KEY);
  if (s) writeItem(SAVE_KEY, s);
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
