// A First shows at once when it answers the player's own tap or card; any other waits up to waitDays for a quiet window
// (the moments queue), and past that it is filed silently (rulings R2, R19). Ladder rungs read the tape's estimate.
export const firsts = {
  waitDays: 3,
  ladder: [
    [60, "lb60"],
    [100, "lb100"],
    [300, "lb300"],
    [500, "lb500"],
    [750, "lb750"],
    [1000, "lb1000"],
    [1147, "lb1147"],
  ] satisfies [number, string][],
  seedling: { leafDays: 6, leaves: 6 }, // her seedling grows a true leaf every 6 days in the pot (render/giant.js)
  signPaintS: 1.2,
};

// MEET {NAME}: the sign paints her name over this many seconds
export const road = { quiet: { mul: 2, lookahead: 2 }, stops: 3, chipMax: 26 };

// [C] the Vine Crawl, lean (rulings R0, R5): guesses only, no review or buzz in Wave 1. Each rival's eyeball is
// est x (1 + bias + sd x z), keyed (never the rivals stream); look is how much of Vance's error is her density (a dense one
// sits low and looks small, so a deep knock means the tape beats his eyeball: the knock is the one good hint). Your guess is
// a range around Vance's line; green: a guess within 10% of the tape. Edna's Sunday tape (rulings R4): every Sunday after
// the Crawl, unless the last tape is fewer than skipWithin days old; it waits wait days for a quiet window.
// hush: at the Crawl the whole Cove goes quiet for your knock, so it is the clearest knock of the year (the mean of
// `hush` knocks' noise).
// knockRead: a knock deeper than 1 - this reads THOONK (she'll tape over), higher than 1 + this reads tonk (under), else
// thunk. Measured over 300 farms (tests/sim/crawl.test.js): reading the hushed knock 61% right, the middle 55%, blind 34%.
export const crawl = {
  guess: {
    tom: [0.4, 0.15] satisfies [number, number],
    vance: [0, 0.12] satisfies [number, number],
    look: 0.8,
    round: 5,
  },
  range: [0.92, 1.08] satisfies [number, number],
  green: 0.1,
  hush: 4,
  knockRead: 0.15,
  sunday: { skipWithin: 2, wait: 2 },
};

// [E] the hands-on close-ups: the bug hunt (rulings R0)
// The close-up looks at the row's cluster from the front (az 0) with fit world units across: fit 4.2 on a 390 px phone is
// ppu 93 px a unit, and the camera squashes the ground's depth to squashZ of that on screen. A row shows up to `bugs`.
export const hands = {
  fit: 4.2,
  ppu: 93,
  squashZ: 0.75,
  bugs: 14,
  reachPx: 28,
  leafReachPx: 40,
  comboS: 0.7,
  comboGran: 5,
  timerS: 10,
  simpleTimer: 1.5,
  crawl: 0.2,
  wander: 2.2,
  area: [1.1, 0.5] satisfies [number, number],
  flee: { r: 1.2, speed: 0.9, ms: 600 },
  speedUp: 0.1,
  speedCap: 0.6,
  // the big leaves a bug can run under: a cluster of n bugs has those whose leavesFrom <= n (a settled-in cluster has
  // more cover: answering early is easier), each holding at most leafCap
  leaves: [
    [0.1, -0.65],
    [-1.45, 0.55],
    [1.5, 0.5],
  ] satisfies [number, number][],
  leavesFrom: [0, 6, 10],
  hideR: 0.12,
  leafCap: 3,
  // the headless thumb (hunt.js playerOf): [skill 0, skill 1] ends of the tap gap, eye-thumb lag, miss (px), first tap (s)
  player: {
    gap: [0.75, 0.3],
    react: [0.4, 0.16],
    aim: [18, 6],
    first: [0.9, 0.45],
  } satisfies Record<string, [number, number]>,
  // the clock a hunt holds: the camera coming in and the ending (base) plus the play, measured from playHunt at the
  // balanced thumb (about half a second a bug), never more than the ring (the pacing harness charges this)
  session: { base: 1.9, perBug: 0.5 },
  bot: { sessions: 2 }, // a bot's hunts a row a day (bugs left when the ring ran out: again)
  grace: 5, // days a row cleared by hand stays clear (a spray: T.patch.bugs.block)
  maxExtraDraws: 8,
};
