export const patch = {
  rows: 7,
  openY1: 4,
  window: ["Jun 1", "Jul 10"] satisfies [string, string], // earlier needs Gran's confirm; later is flagged "won't make it"
  plantNudge: "Jun 22", // the planting goal says what's at stake if nothing is in yet
  // Classic waves Jun 12 / Jul 3 / Jul 10 and the minis last, Jul 10: the kids come at the end of October, and W4 is the
  // biggest weekend, so Gran keeps two late waves for it. (Polish wave: Jun 12 / Jun 26 / Jul 8 + Mini Jul 6 left the
  // field bare by 3 pm on W4 Sunday in ~40% of years, every warm September; now ~10%, at the same money.)
  gransPlan: [
    ["classic", "Jun 12"],
    ["classic", "Jul 3"],
    ["classic", "Jul 10"],
    ["mini", "Jul 10"],
  ] satisfies [string, string][],
  gransRows: [0, 2, 3, 1], // which row each plan entry fills: Classic and Mini up front (§4)
  gransExtra: [
    ["classic", "Jun 19"],
    ["mini", "Jun 30"],
    ["classic", "Jul 2"],
  ] satisfies [string, string][], // "Gran's usual" for rows 5-7 (Y2+): no fads
  ghostWhisker: [3, 0.06] satisfies [number, number], // +/-(3 + 0.06 x DTM) days; narrows to +/-0 as real weather comes in
  ghostSettle: 15, // the fixed +3 shrinks over the last 15 growth units
  growth: { base: 1.15, fog: 0.6, heat: 1.25, dryBelow: 0.3, dryMul: 0.6 },
  stages: [
    [0, "seeded"],
    [5, "sprouts"],
    [20, "vines"],
    [40, "flowers"],
    [55, "green"],
  ] satisfies [number, string][], // then ripe at DTM + offset
  fruitSetAt: 55,
  beeWindow: [40, 55] satisfies [number, number],
  cohorts: { offsets: [-6, -3, 0, 3, 6], shares: [0.1, 0.2, 0.4, 0.2, 0.1] },
  bees: { perHive: 0.03, f: 0.6 }, // n x (1 + 0.03 x hives x beeFrac)
  compost: 1.08,
  health: { start: 1.0, floor: 0.5 },
  // after fruit set a sick vine drops green fruit in proportion to the health it loses (so late bugs still matter)
  aging: {
    prime: 1,
    heat: 1.5,
    mildewLife: 0.7,
    barn: 0.35,
    softSlump: 0.8,
    softPrice: 0.5,
    rottenShow: 4,
  },
  moisture: {
    start: 0.7,
    base: 0.03,
    sun: 0.06,
    heat: 0.04,
    rain: 0.35,
    dry: 0.3,
    wet: 0.85,
    wetMildew: 2,
    dryHealth: 0.01,
    thirsty: 0.35,
    frozenFrom: "Oct 1",
  }, // from Oct 1 Gran keeps the hose going (the FAB is RING UP by then)
  water: { add: 0.5, perRow: 2 }, // Water All: M += 0.5 for $2 x planted rows
  bugs: {
    from: "Jul 1",
    minAge: 25,
    rate: 0.025,
    clearMul: 1.4,
    clearF: 0.3,
    fogMul: 0.7,
    fogF: 0.6,
    neighbour: 0.03,
    infested: 0.5,
    grow: 0.07,
    health: 0.012,
    squish: 0.35,
    buttons: 3,
    buttonSeconds: 3,
    chainSeconds: 1.5,
    spray: 15,
    block: 14,
    start: 0.15,
    forced: 0.3,
    compost: 0.8,
  }, // a new cluster starts at 0.15; Gran's Jul 20 teaching cluster at 0.3
  mildew: {
    fromYear: 2,
    window: ["Jul 1", "Sep 30"] satisfies [string, string],
    base: 0.01,
    fog2: 0.05,
    health: 0.004,
    primeMul: 0.7,
    spray: 10,
    cure: 0.8,
    protect: 10,
    start: 0.35,
    grow: 0.04,
    gone: 0.1,
    compost: 0.8,
    forceBy: "Jul 25",
  }, // milk leaves 20% of it; under 0.1 it's gone
  barn: {
    cap: 60,
    loft: 180,
    cutFrom: "Sep 1",
    restockN: 12,
    lessonUntil: "Sep 30",
  },
  display: { large: 16, mini: 28 }, // pumpkins drawn per row = round(slots x stock / yield)
  fullness: {
    frontBonus: 1.3,
    frontRows: 2,
    good: 0.6,
    goodSat: 5,
    bad: 0.25,
    badSat: -8,
    firstImpression: 0.3,
    firstSat: -3,
    varietySat: 3,
    varietyMax: 9,
  },
  trucked: {
    n: 40,
    price: 200,
    notice: 0.25,
    beaver: 0.4,
    owl: 0.35,
    pelican: 0.1,
    sat: -15,
    menuFromYear: 4,
    deliverDays: 1,
  },
  // honey accrues on f < 0.5 days, 0.1 jar per hive; a hive holds 3 jars ("full"), then waits for you
  hives: {
    start: 4,
    max: 6,
    honeyF: 0.5,
    honeyPrice: 10,
    honeyBuy: 0.15,
    fullBy: "Aug 24",
    jarPerDay: 0.1,
    cap: 3,
    // [B] honey after its lesson is a chore, not a game (rulings R4): in year 1 Gran shelves the jars once a week (one
    // toast); from year 2 the hives ask for you at most once a week. The year-1 lesson waits for a quiet window (lessonWait
    // days at most, then it runs anyway: a lesson is never lost).
    shelveEvery: 7,
    pinEvery: 7,
    lessonPrio: 30,
    lessonWait: 10,
  },
  // the projection behind the Sep 15 parking-lot offer and the forecast bar's weekend dots (season.js may replace it)
  project: { coveredGood: 0.7, coveredThin: 0.3 },
  // [B] the Planting Table (plan §3.8, rulings R3): you drag a row's ripe window onto October's weekends with the clock
  // stopped; the weekends are magnets (the sowing day snaps to the best one for the weekends the window covers). A row is
  // "ripe for" a weekend when its projected prime fruit on that Saturday is at least max(labelMin, labelShare x its set).
  // Gran teaches rows 1 and 2 in year 1 (lesson), then hands over. Years 2+: Gran opens it on Apr 20 (T.story.y2plus) and
  // her usual fills the empty rows if nothing is planned by y2Until.
  // maxVh: the Table's height on a phone (69: it reaches just under the Next-up chip, with Plant and the chips above the fold).
  // plateau: sowing days whose worst target weekend is within this many fruit of the best tie (the Table takes the middle).
  // y2Short / y2Soft: last October's line names a weekend that ran out (that many unmet wants) or went soft (that many).
  table: {
    maxVh: 69,
    nudgeDays: 2,
    labelMin: 20,
    labelShare: 0.25,
    maxGestures: 12,
    lesson: [
      ["classic", [0, 0]],
      ["mini", null],
    ],
    plateau: 0.5,
    y2Until: "Jun 1",
    y2Short: 10,
    y2Soft: 15,
  },
  // [B] the October crates (plan §3.9, rulings R9): each weekend's wants (projectDemand x demandK, calibrated against the
  // real season in tests/balance/shelf.test.js) and what the rows will have ripe for it. Levels: thin, good, full. A slip (a
  // threat) is a weekend losing a level, >= slipMin of its met, to something you can fix (slipCauses), at most one a weekend
  // every slipEveryDays. Gran's tally speaks every everyDays when a level moved. A sowing waits sowingLateDays for its window.
  // fogF: a growing day this foggy counts toward a row's lost fog days. feedShare: a row feeds a weekend's crate when it
  // gives it this share of its supply (the causes, the stake flag's label).
  shelf: {
    demandK: { large: 1.4, mini: 1.4 },
    demandW: { y1: [0.74, 0.73, 1.5, 1.12], later: [0.77, 0.87, 1.1, 0.99] },
    levels: [0.3, 0.6, 0.9],
    slipMin: 0.08,
    slipEveryDays: 5,
    slipCauses: ["dry", "bugs", "mildew"],
    tally: { everyDays: 14, until: "Sep 20" },
    healthScale: 0.5,
    sowingLateDays: 5,
    fogF: 0.75,
    feedShare: 0.2,
    slipDry: 1,
    hurtMin: 0.01,
    hyst: 0.04,
    spread: [0.5, 0.25] satisfies [number, number],
    dryAhead: 5,
    slipGapDays: 3,
    windowWaitDays: 7,
  },
  // (sowingLateDays 5, not 3: a lesson keeps moments 12 s clear behind it, 3.3 June days, so 3 days could never outwait one.
  // spread [a, b]: fruit still to ripen counts b of itself a x its whisker early and b as late. dryAhead: on a thirsty
  // morning the projection lets the next days grow at the dry rate (if nobody waters this week). slipGapDays: between slips.
  // windowWaitDays: how long the Jun 1 "window's open" toast may wait for a quiet morning when nothing is planned yet.)
  // [B] the June fog job (rulings R8): a scheduled sowing morning in pea soup asks "sow anyway or wait a day". on: false
  // when the harness says the two don't differ materially (tests/balance/shelf.test.js measures it either way).
  fogJob: { on: false, f: 0.82, perYear: 2, slowDays: 4, slowMul: 0.5 },
};
