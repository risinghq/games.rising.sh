import type { Biome } from "../types";
import { saltOf } from "../rand";

export const RANDOM_MAP_SIZE = 108;
export const RANDOM_PREFIX = "random-";
export const BIOMES: readonly Biome[] = [
  "temperate",
  "desert",
  "arctic",
  "volcanic",
  "tropical",
];

/** The seed as players share it: lowercase base 36. */
export const seedCode = (seed: number): string => (seed >>> 0).toString(36);

/**
 * A seed from whatever a player typed: a base-36 code (1–6 chars, or a 7-char
 * one that is some seed's exact code, as about half of rolled seeds are) as
 * is, any other text hashed.
 */
export function seedFromText(text: string): number {
  const t = text.trim().toLowerCase();
  if (/^[0-9a-z]{1,6}$/.test(t)) return parseInt(t, 36) >>> 0;
  const v = /^[0-9a-z]{7}$/.test(t) ? parseInt(t, 36) : NaN;
  return v <= 0xffffffff && seedCode(v) === t ? v >>> 0 : saltOf(t) >>> 0;
}

export const randomMapId = (biome: Biome, seed: number): string =>
  `${RANDOM_PREFIX}${biome}-${seedCode(seed)}`;

const ID_RE =
  /^random-(temperate|desert|arctic|volcanic|tropical)-([0-9a-z]{1,7})$/;

export function parseRandomMapId(
  id: string,
): { biome: Biome; seed: number } | null {
  const m = ID_RE.exec(id);
  if (!m) return null;
  const v = parseInt(m[2]!, 36);
  // canonical codes only, so one map has exactly one id
  if (!(v <= 0xffffffff) || seedCode(v) !== m[2]) return null;
  return { biome: m[1] as Biome, seed: v >>> 0 };
}

export const isRandomMapId = (id: string): boolean =>
  id.startsWith(RANDOM_PREFIX);

/** A fresh random map id (menu side: Math.random is fine there); biome omitted → any biome. */
export function rollRandomMapId(
  biome?: Biome,
  rnd: () => number = Math.random,
): string {
  const b = biome ?? BIOMES[Math.floor(rnd() * BIOMES.length) % BIOMES.length]!;
  return randomMapId(b, Math.floor(rnd() * 4294967296) >>> 0);
}
