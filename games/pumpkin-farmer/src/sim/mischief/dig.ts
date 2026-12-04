// Biscuit's dig.
import type { State } from '../types.js';
import { M } from './ctx.js';

// ------------------------------------------------------------ Biscuit's dig
export function digCause(s: State) {
  if (s.weather.rain) return null;
  if ((s.weather.days[s.clock.day - 1]?.rain)) return 'soft';
  return s.weather.f < M.dig.dryF ? 'dry' : null;
}
