import { T } from './t.js';
import type { Rival, RivalId } from './types.js';

/** One family species' row in T.species. */
export interface SpeciesTuning {
  walk: number; patience: number; prefs: Record<string, number>;
  kidMini?: number; kids?: number; tips?: number[]; tipFull?: number; trucked?: number; howlSat?: number; photo?: number;
  viral?: number; from?: number; noWagon?: boolean; raftSat?: number; swim?: number; barkSat?: number; seaSat?: number;
  haulOut?: number;
}
export type SpeciesId = (typeof T.species.list)[number];
export const isSpecies = (id: string): id is SpeciesId => T.species.list.some((sp) => sp === id);
/** The row for a species read from data (a save, a family); undefined for one the tuning does not know. */
export const findSpecies = (id: string): SpeciesTuning | undefined => (isSpecies(id) ? T.species[id] : undefined);
/** The row for a species the sim placed itself: an unknown one is a bug. */
export function speciesOf(id: string): SpeciesTuning {
  const row = findSpecies(id);
  if (!row) throw new Error(`unknown species ${id}`);
  return row;
}

export const RIVAL_IDS = ['vance', 'tom', 'mavis', 'hoot', 'vale', 'raccoons', 'lindqvist'] as const;
/** Whether an id names a rival (not 'record' or a player entry). */
export const isRivalId = (id: string): id is RivalId => RIVAL_IDS.some((x) => x === id);
/** A rival by id, or undefined for an id that is not a rival (such as 'record'). */
export function rivalOf(id: string): Rival | undefined {
  const k = RIVAL_IDS.find((x) => x === id);
  return k === undefined ? undefined : T.rivals[k];
}
