// The game core (architecture §3.4): state creation, the module registry and hook order, ctx, dispatch, the clock
// (day steps, weekend ticks, the real-time app clock with speed rules), phases and the Game wrapper.
//
// Phases: newgame -> grow (Apr 1 - Sep 30, day steps) -> october (sub: weekday | weekend | card) -> weighoff (eve of
// Oct 25 and Oct 26, beat-driven) -> halloween (beat-driven) -> winter (menus) -> winter/beginYear -> grow ...
// Core out-events: { type: 'day', day }, { type: 'dayEnd', day }, { type: 'phase', from, to }, { type: 'unlock', flag },
// { type: 'alert', id, threat, text?, cls?, speaker?, kind? }, { type: 'meta' } (new-farm details changed).
//
// [foundation] growing-year seams (plan §6.0, §6.1; contract in docs/architecture.md §3.3-§3.4):
//   - modules may declare after: { '<action type>': (s, a, res, ctx) => void }, run in module order after any successful action
//   - only threats drop the speed (alert, T.clock.threats); Skip also stops on out-events that ask it to (stopsSkip)
//   - a hands-on close-up holds the clock (s.clock.hands, hands/open | hands/close; transient: always saved as null)
//   - clock/skip { to } skips at most to that day (the Next-stop chip's target)
export { STREAMS, BEAT_PHASES, stopsSkip } from './core.js';
export { makeCtx, isThreat } from './ctx.js';
export { createGame, startGame } from './create.js';
export type { NewGameOpts } from './create.js';
export { speedRules } from './speed.js';
export { isBlocked, isHeld, advanceDays, advanceTicks, tickReal } from './clock.js';
export { ACTIONS, dispatch } from './actions.js';
export type { DispatchResult } from './actions.js';
export { Game } from './wrapper.js';
export type { GameListener } from './wrapper.js';



