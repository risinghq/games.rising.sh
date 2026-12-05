// ------------------------------------------------------------ §7 pumpkin season
export const season = {
  // Base_y = 17 (1 + 0.12 (y - 1)), capped at y = 8 (design 22): the design's own ~20-24 families a year-1 day (with
  // R ~4 and buzz), growing to ~38 a day by Y5, which a 7-row field and a phone screen can both still hold
  base: 17,
  growth: 0.12,
  capYear: 8,
  rep: [0.7, 0.1] satisfies [number, number], // REP = 0.7 + 0.1 R (design 0.55 + 0.15 R): a gentler in-season word-of-mouth loop
  wx: { base: 1.15, fog: 0.5, heat: 1.6, rain: 0.5 },
  buzz: [-0.2, 0.6] satisfies [number, number],
  parkingLotPatch: { fromYear: 4, arrivals: 0.95 },
  weekday: 0.15, // weekday families = 0.15 x Base x REP x WX
  panic: 0.5, // Panic Night = 0.5 x Base families in 30 s
  hourly: [0.8, 1.0, 1.15, 1.2, 1.15, 1.05, 0.95, 0.7], // arrival weights 9:00-16:00
  owlsFrom: 900,
  dwell: [70, 90] satisfies [number, number],
  visibleCap: { phone: 16, desktop: 24 },
  expectedY1: {
    day: 20,
    W1: 16,
    W4: 26,
    heat: [40, 45] satisfies [number, number],
    season: 230,
  },
  // the lot is what keeps the crowd legible on a phone: 9 + gravel 4 = 13 on foot on an ordinary busy day (design 10,
  // gravel 6, beach 6); past that, cars wait on Route 46. Howie (+4), the beach (+4) and Gran (+3) are the busy-day valves.
  // [integration] the beach is +4 again (the motion pass had made it +5): on the one-way road a heat-wave crowd with the
  // shuttle running put 5.1% of Y4 weekend minutes over the phone's 16 on foot (limit 5%); at +4 it is 4.4% and the
  // heat wave with every lever pulled still turns only ~13% of cars away (band 5-15%). layout ROAD.sand has one space each.
  parking: { y1: 9, beach: 4, gravel: 4, howie: 4, gran: 3 },
  road: {
    patience: [30, 60] satisfies [number, number],
    heat: 0.7,
    howie: 1.5,
    gran: 1.5,
    turnR: -0.005,
    meterCars: 12,
    amber: 5,
    red: 10,
    howls: [0.5, 0.75] satisfies [number, number],
  },
  tellHal: { mul: 0.5, ticks: 60 },
  beachSat: -3,
  beachPelicanSat: 3,
  family: { kids: 2 },
  // A visit is ~100 game-minutes from the car pulling in to it pulling away (the lot and the phone's crowd both count
  // it), with families strolling at 2.6 u/s: picking 6-11 minutes a row (design 10-20) keeps time to walk
  walkToGate: 8,
  pickTicks: [4, 9] satisfies [number, number],
  possumPick: 1.33,
  // Detours at a stroll (design: the giant always for Photo Families and 40% of the rest, the maze 35%, raccoon kits
  // to the hay fort 80%): the giant corner is a ~25-unit round trip from the front rows, ~10 s of walking, so half the
  // Photo Families and a few fans make it, plus half the families who end up in the back rows (from row 5, beside
  // her); kits climb the hay fort beside the stand while their parent waits in line (raccoons 80%, others 25%;
  // possum joeys stay on mom's back) instead of walking the family there
  detour: {
    giantPhoto: 0.5,
    giant: 0.08,
    giantNear: 0.3,
    nearRow: 4,
    maze: 0.12,
    mazeTicks: 12,
    mazeKids: 5,
    fortKids: 5,
  },
  premium: { chance: -0.12, sensitive: -0.35 },
  bubbleTicks: 24,
  substitute: 0.5,
  softInstead: 0.5, // a [?] lasts 4 s at 1x (design 30 ticks: 3.75 s)
  queue: { spots: 8, patience: 37, waitFree: 15, perTicks: 3, maxPenalty: 30 },
  strays: 0.3,
  strayRadius: 2,
  servers: { gran: 18, dez: 8 },
  you: { buffer: 2 },
  rush: { window: 12, max: 5, tip: 0.05 },
  tiers: { bargain: 0.85, fair: 1, premium: 1.25, fromYear: 2 },
  // Your sprint, in world units per real second at 1x like the rest of the motion numbers below: twice a family's
  // stroll, so a dash across the yard reads as running; stations are 1.3-3 s apart (the giant corner 3 s, by the
  // corral gate). A loaded wagon is hauled at a walk, 0.7 of it (4.2 u/s): a long, leaning stride with a hand back on
  // the handle, never a run (render/folk.js `pull`).
  farmer: { speed: 6, wagon: 0.7 },
  // restockLoad 1 (design 8): the barn has the wagon loaded and waiting, so your farmer grabs it and turns round; with
  // the farm's short cuts a restock is 4.8-5.7 s from the tap at the stand to the first fruit popping in at 1x
  actions: {
    tryAccept: 0.7,
    tryRegular: 0.85,
    trySat: 8,
    fetchSat: 15,
    restockLoad: 1,
    restockN: 12,
    popMs: 40,
    cutTicks: 10,
    treatTicks: 10,
  },
  wagons: { y1: 6, add: 4, price: 150, max: 14 },
  overnight: { n: 30, bea: 40, below: 0.5 }, // Fri and Sat nights only (design 20 every night)
  density: {
    y1: [8, 15] satisfies [number, number],
    y3: [18, 28] satisfies [number, number],
    y3hires: [12, 20] satisfies [number, number],
  },
  sat: {
    start: 60,
    min: 0,
    max: 100,
    adult: 15,
    kid: 10,
    soft: 3,
    suggested: 8,
    alone: 3,
    adultMiss: -10,
    kidMiss: -10,
    noWagon: -5,
    bargain: 5,
    premiumSensitive: -10,
    premiumOther: -3,
    gawk: 5,
    golden: 8,
    goldenPhoto: 15,
    kidsFun: 5,
    cosy: 3,
    beach: -3,
    beachPelican: 3,
    trucked: -15,
    joey: 25,
    joeyAll: 5,
    playDead: -10,
  },
  stars: { div: 20, min: 1, max: 5 },
  R: { start: 3.0, k: 0.02, weekdayWeight: 0.25, carryMid: 3, carry: 0.75 },
  // photo5 0.02 (design 0.04): buzz counts happy Photo Families, so it grew with the crowd and pinned at +0.6 from year 3
  buzzK: { decay: 0.6, photo5: 0.02, low: -0.03 },
  // ---- [season slice] numbers the design leaves to the build (movement, pacing, the bots' attention)
  // ---- motion: what the eye sees at 1x, in world units per real second (adults are ~1.5-1.8 units tall). The sim moves
  // a walker speed / ticksPerSecond each tick, so the weekend's length in real time never changes how fast anyone looks.
  walk: 2.8, // a family's stroll (x species walk: possums 2.1, coyotes 3.4); kids keep up with a hop
  crossHurry: 1.6, // ...and they hurry across the road (after waiting at the kerb for a gap)
  // cars (sim/traffic.js, layout ROAD) cruise the lane at 8 u/s, pull away at 12 u/s/s and brake at 16 (never harder),
  // take the bend at the lane's end at 6.5, drive the beach road at 8, use the spur to the beach lot at 6 and back out
  // of a space on the sand at 3, and keep a gap of 0.5 behind the car ahead (they are 1.5 long). A car off the spur
  // waits for a gap to join, and after 0.5 s asks the cars that can still stop to let it in. A walker within 0.6 of a
  // car's path up to 3 ahead (a family crossing at a gate) stops it. At a space a family is out in 1 tick, and in in
  // 1. A pick-up car waits in the fog until its family is within 14 ticks (2.3 s) of walking out of the stand
  // (the queue ahead of them, the till, and the walk), so it pulls up as they come out.
  car: {
    speed: 8,
    accel: 12,
    brake: 16,
    bend: 6.5,
    sand: 8,
    bay: 6,
    back: 3,
    ask: 0.5,
    length: 1.5,
    gap: 0.5,
    lat: 0.6,
    look: 3,
    drop: 1,
    board: 1,
    call: 14,
  },
  maxRows: 3, // rows a family browses before it settles (Perfect Seekers browse all 3)
  fort: { raccoon: 0.8, others: 0.25, ticks: 10 },
  giantTicks: 8,
  mazeShow: 0.2, // kits climb the fort; gawking; maze kids peek
  closing: 990, // 16:30: browsers head for the stand so the last families leave by 17:00
  queueReady: 1.4, // a family this close to the counter can be rung up
  bubbleHold: 24, // ticks a tapped [?] waits while you choose
  answerWait: 90, // a family waits this long for your farmer to arrive with an answer
  noWagonTicks: 16, // the "no wagon" bubble is only a sigh
  honeyPrice: 10,
  beaverTip: [2, 5] satisfies [number, number],
  review: { chance: 0.45, keep: 12, fresh: 40 }, // fresh: lines remembered so the ticker doesn't repeat itself
  candidates: 160, // families pre-drawn per weekend day (common random numbers: N picks the first N)
  weekdayLast: "Oct 23", // weekday trickle Oct 1-23
  // year-1 lessons; first: the family already at the curb when the gate opens on the first Saturday (RING UP)
  scripted: {
    first: "raccoon",
    foxAt: 546,
    possumAt: 547,
    joeyAfter: 26,
    wagons: 3,
    wagonRow: 3,
    granStock: 12,
  },
  howlCooldown: 40, // ticks between Hal's traffic howls
  bot: {
    // design §14 attention models (bots only). A person's timings are real seconds at 1x.
    attentive: { serveWait: 20, rows: 1 }, // ring up when two are waiting; a lone family is Gran's (18 ticks) unless she is
    // slow; checks the rows every second
    realistic: {
      react: [1.5, 4] satisfies [number, number],
      perWindow: 5,
      window: 12,
      rows: 3,
    }, // 1.5-4 s reaction, <= 25 actions/min, rows every ~3 s
    novice: {
      serveEvery: 1,
      bubbles: 0.4,
      react: [2, 4] satisfies [number, number],
    },
    restockBelow: 0.3,
    strayAt: 2,
    roadAt: 5,
  },
};
