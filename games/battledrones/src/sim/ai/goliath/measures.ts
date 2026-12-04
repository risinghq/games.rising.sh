// Small measures shared by the parts.
import { BUILDINGS, UNITS } from '../../balance';
import { type KnownBuilding } from '../../fog';
import { readyFirepower } from '../../goliath';
import { type Unit } from '../../types';
import { type P } from './memory';

export const value = (us: readonly Unit[]) => us.reduce((v, u) => v + UNITS[u.kind].cost, 0);
export const byId = (a: { id: number }, b: { id: number }) => a.id - b.id;
export const hpShare = (u: Unit) => u.hp / UNITS[u.kind].hp;
export const kbCentre = (kb: KnownBuilding): P => ({ x: kb.tx + BUILDINGS[kb.kind].size / 2, y: kb.ty + BUILDINGS[kb.kind].size / 2 });

/**
 * What an enemy unit is worth as a threat right now: its price, except a
 * Goliath, which is worth its list price times what it can still fire and
 * how much of it is left.
 */
export function threatValue(u: Unit): number {
  if (!u.goliath) return UNITS[u.kind].cost;
  return UNITS.goliath.cost * (0.5 * readyFirepower(u) + 0.5 * hpShare(u));
}
