import type { Month } from './types.js';

// ------------------------------------------------------------ §2 year loop and pacing
export const calendar = {
  months: [['Apr', 30], ['May', 31], ['Jun', 30], ['Jul', 31], ['Aug', 31], ['Sep', 30], ['Oct', 31]] as [Month, number][],
  oct1Dow: 4,                                   // Oct 1 is always a Thursday (0 = Sun)
  lastDay: 213,                                 // Oct 31
  // real seconds per in-game day at 1x (§2 table)
  secondsPerDay: [['Apr 1', 2.0], ['Jun 1', 3.6], ['Sep 1', 2.5]] as [string, number][],
  weekdaySeconds: 1.5,                          // October weekdays (summary toast)
  // 9:00, 16:00, 17:00. 6 game-minutes a real second: an 80 s day at 1x, 40 s at 2x (design 8 and 60 s: at 8 the crowd
  // had to stride ~10 world units a second to fit a visit in; see the motion notes in T.season)
  weekend: { open: 540, gateClose: 960, close: 1020, ticksPerSecond: 6 },
  weekends: [                                   // W1-W4 Saturdays and demand multipliers (§7 WK)
    { id: 'W1', sat: 'Oct 3', mult: 0.8 }, { id: 'W2', sat: 'Oct 10', mult: 1.0 },
    { id: 'W3', sat: 'Oct 17', mult: 1.15 }, { id: 'W4', sat: 'Oct 24', mult: 1.3 },
  ],
  dayMult: { sat: 1.0, sun: 0.9 },              // §7 DAY
  weighoff: 'Oct 26', eve: 'Oct 25', halloween: 'Oct 31',
  panicNight: { date: 'Oct 30', fromYear: 3, seconds: 30, start: 1080, end: 1200 }, // 18:00-20:00
  winterMonths: 'Nov-Mar',
};
