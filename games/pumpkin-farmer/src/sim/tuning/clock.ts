export const clock = {
  speeds: { grow: [0, 1, 2, 4], weekday: [0, 1], weekend: [0, 1, 2] }, // §2 speed controls
  skip: 16,                                     // Skip runs at 16x until the next beat
  bulletTime: 0.5,                              // weekend clock while any sheet is open
  idleNudge: 8,                                 // s at 1x with nothing urgent before the 4x button pulses (the second idle)
  // [foundation] only threats drop the speed to 1x (plan §2.3). id -> 0: always a threat; 'year': only the year's first;
  // n: only when the same alert hasn't come in the last n days (the first THIRSTY of a dry spell). Anything else (tinLow,
  // honeyFull, kelp, later bug clusters) is news and keeps the speed. An alert may say { threat: true | false } itself.
  threats: { heatForecast: 0, heat_wave: 0, creak: 0, giantThirsty: 0, shelfSlip: 0, bugs: 'year' as const, thirsty: 5 },
};
