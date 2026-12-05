import { worldPick } from "../../rand";
import type { World } from "../../types";
import { SURVIVAL } from "./config";
import type { RegularTheme, WaveTheme } from "../../survival-types";

export const THEME_NAMES: Record<WaveTheme, string> = {
  air: "Air Raid",
  armour: "Armour Column",
  artillery: "Artillery",
  mixed: "Mixed Assault",
  swarm: "Bot Swarm",
  boss: "Boss",
};

/** What beats each theme (shown to the player ahead of the wave). */
export const THEME_COUNTERS: Record<WaveTheme, string> = {
  air: "Flak, Turrets, SAMs, Raptors",
  armour: "Lancers, Mastodons, Wasps",
  artillery: "rush the guns with Stingers, Wasps",
  mixed: "a mixed army, Turrets",
  swarm: "Mortars, Turrets, Hornets, Sniper Teams",
  boss: "everything you've got",
};

const BOSS_NAMES = ["Mastodon Spearhead", "Bomber Wing", "Elite Strike Force"];
/** The regular theme each boss grows out of: the four waves before it always include one. */
const BOSS_PREVIEW: RegularTheme[] = ["armour", "air", "mixed"];

/** Seeded Fisher–Yates shuffle (a copy). */
function shuffled<T>(
  w: World,
  items: readonly T[],
  salt: string,
  ...keys: number[]
): T[] {
  const perm = [...items];
  for (let i = perm.length - 1; i > 0; i--) {
    const j = worldPick(w, i + 1, salt, ...keys, i);
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  return perm;
}

/** Themes that can open a run: ground waves the starting army can fight. */
const OPENERS: ReadonlySet<WaveTheme> = new Set(["armour", "mixed", "swarm"]);
/**
 * Themes the first block always plays: each needs its own answer (anti-air,
 * anti-infantry), so the defender meets them while they are small.
 */
const FIRST_BLOCK: ReadonlySet<WaveTheme> = new Set(["air", "swarm"]);

/**
 * Which theme (index into SURVIVAL.themes) sits out each block of a cycle of
 * `themes.length` blocks: every theme once per cycle, in a seeded order that
 * never benches a theme in the block before a boss it previews (BOSS_PREVIEW),
 * a FIRST_BLOCK theme in the first block, nor one theme twice running.
 */
function benchOrder(w: World, cycle: number): number[] {
  const all = SURVIVAL.themes;
  const L = all.length;
  const prevLast = cycle > 0 ? benchOrder(w, cycle - 1)[L - 1] : -1;
  const ok = (order: number[]) =>
    order[0] !== prevLast &&
    (cycle > 0 || !FIRST_BLOCK.has(all[order[0]!]!)) &&
    order.every(
      (t, i) =>
        all[t] !== BOSS_PREVIEW[bossVariant(w, (cycle * L + i) * 5 + 5)],
    );
  const idx = all.map((_, i) => i);
  // a few seeded draws find one: each slot rules out at most three themes, and
  // no theme is ruled out of more than three slots (bosses repeat at most twice in five)
  for (let k = 0; k < 64; k++) {
    const order = shuffled(w, idx, "wave-sitout", cycle, k);
    if (ok(order)) return order;
  }
  return shuffled(w, idx, "wave-sitout", cycle, 0);
}

/**
 * The four regular themes of block `block` (waves 5b+1 … 5b+4), in order.
 * With more themes than slots, one sits the block out (benchOrder).
 */
function blockThemes(w: World, block: number): RegularTheme[] {
  const all = SURVIVAL.themes;
  let pool = [...all];
  if (all.length > 4) {
    const out = benchOrder(w, Math.floor(block / all.length))[
      block % all.length
    ]!;
    pool = pool.filter((_, i) => i !== out);
  }
  const perm = shuffled(w, pool, "wave-theme", block).slice(0, 4);
  if (block === 0) {
    // the opener is always a ground wave the starting army can fight
    const i = perm.findIndex((t) => OPENERS.has(t));
    if (i > 0) [perm[0], perm[i]] = [perm[i]!, perm[0]!];
  }
  return perm;
}

/** The theme of wave n: a boss every 5th, the others a seeded rotation (blockThemes). */
export function waveTheme(w: World, n: number): WaveTheme {
  if (n % 5 === 0) return "boss";
  const perm = blockThemes(w, Math.floor((n - 1) / 5));
  return perm[((n - 1) % 5) % perm.length]!;
}

/** Display name of wave n's theme (bosses have their own). */
export function waveName(w: World, n: number): string {
  if (waveTheme(w, n) !== "boss") return THEME_NAMES[waveTheme(w, n)];
  return BOSS_NAMES[bossVariant(w, n)]!;
}

/** Which boss wave n is: every three bosses are a seeded shuffle of the three. */
export function bossVariant(w: World, n: number): number {
  const k = n / 5 - 1;
  const cycle = Math.floor(k / 3);
  const perm = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = worldPick(w, i + 1, "wave-boss-order", cycle, i);
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  return perm[k % 3]!;
}
