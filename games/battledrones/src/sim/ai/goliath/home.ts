// Home: the HQ, or where it stood.
import { goliathsOf } from '../../goliath';
import { type Faction, type World } from '../../types';
import type { AiState } from '../commander';
import { byId } from './measures';
import { memo, type P } from './memory';


/** Note the HQ's centre while it stands (tickAi, every pass). */
export function noteHome(s: AiState, at: P): void {
  memo(s).home = { x: at.x, y: at.y };
}

/**
 * Home for a side with no HQ: where it stood (the frame stays the same),
 * else — never had one (Nomads) — where its first Goliath stood when first
 * asked (where the HQ would have been), else the map centre.
 */
export function lostHome(w: World, faction: Faction, s: AiState): P {
  const m = memo(s);
  if (m.home) return m.home;
  const g = goliathsOf(w, faction).sort(byId)[0];
  if (!g) return { x: w.width / 2, y: w.height / 2 };
  m.home = { x: g.x, y: g.y };
  return m.home;
}
