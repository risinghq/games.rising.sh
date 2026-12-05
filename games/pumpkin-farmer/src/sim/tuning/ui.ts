// ------------------------------------------------------------ §12 UI numbers the sim and UI share
export const ui = {
  hud: 52,
  nextUp: 36,
  weekendRow: 32,
  station: 56,
  dock: 64,
  fab: 64,
  pin: 48,
  maxPins: 12,
  marleneIntroFog: 0.6, // extra fog while the Mayor introduces Marlene on the dock (new-farm intro)
  sheetMax: 0.46,
  dialogMax: 0.3,
  decisionButton: 56,
  tapMin: 44,
  desktop: 900,
  textScale: [1, 1.15, 1.3],
  tap: { px: 10, ms: 300, hitPx: 24 },
  zoom: { patch: 1.1, giant: 1.8, stand: 1.8, home: 0.55 },
  glide: { seconds: 0.6, touchedWithin: 2, toward: 0.65, back: 4 },
  autosaveWeekend: 20, // back: s before the director's look returns
  // [foundation] the shared moment components (plan §2.2, rulings R12): a banner shows 1.8 s (2.6 s BIG) plus reading time
  // for the character's line inside it; titles <= 16 characters at 28 px; a poke caption lives 1.8 s + 40 ms a character
  banner: {
    ms: 1800,
    bigMs: 2600,
    perChar: 40,
    maxMs: 6500,
    titleMax: 16,
    shieldMs: 450,
    queue: 4,
  },
  caption: { ms: 1800, perChar: 40, maxChars: 110 },
  bubble: { width: 320, gutter: 16 },
};
