// ------------------------------------------------------------ §10 surprise director
export const events = {
  gap: { grow: 45, weekend: 30 }, // notables at least this far apart (1x-seconds)
  afterIntro: 20, // no random notable within 20 s after an intro
  pity: { grow: 150, weekend: 80, mul: 3 }, // rates x3 after this long without a notable (weekend: one selling day, design 100)
  novelty: 0.6, // lambda x 0.6^(times seen in the last two years)
  maxShare: 0.25, // no type above 25% of a year's notables
  y1Gap: 90,
  y1MaxGap: 150, // year 1: random notables only fill gaps
  target: {
    grow: [0.4, 0.65],
    weekend: [0.6, 1.0],
    minorPerMin: 1,
    storyPerYear: 2,
    notablesPerYear: [13, 16] satisfies [number, number],
  },
  toastGap: 30, // at most one notable toast per 30 real seconds (UI)
  logKeep: 400,
  // catalogue numbers by event id (owning module in brackets)
  cat: {
    // [A] the catchable swarm stays the director's notable (its free hive or jars); in year 1 it waits for the honey lesson,
    // and before that the bees' swarm is a look-only delight, a "bee day after a sulk" at the scarecrow (T.mischief.swarm)
    swarm: {
      months: ["Jun", "Jul", "Aug", "Sep"],
      f: 0.4,
      hives: 4,
      rate: 0.03,
      weighoff: 0.15,
      cooldown: 20,
      cap: 2,
      tapSeconds: 15,
      jars: 6,
      maxHives: 6,
    }, // [patch]
    kelp: {
      months: ["Jul", "Aug", "Sep"],
      rate: 0.04,
      breakRate: 0.25,
      cooldown: 15,
      cap: 3,
      tapDays: 2,
      freeDays: 7,
    }, // [giant] breakRate: the day after rain or a heat wave's end
    // [A] a delight in the growing year (a ✦ pin; tap it to log her): 0.04 a clear day in year 1, 0.025 later
    whale: {
      months: ["Apr", "May", "Jun", "Jul", "Aug", "Sep"],
      f: 0.5,
      rate: 0.025,
      y1Rate: 0.04,
      weekendRate: 0.06,
      cooldown: 25,
      capGrow: 2,
      capSeason: 1,
      tapDays: 2,
      crowdTicks: 72,
      crowdShare: 0.5,
      returnSat: 8,
    }, // [events + season] crowdTicks: ~5 s at the shore after a ~5 s stroll there (design 40)
    quarter_sun: {
      months: ["Jun", "Jul", "Aug"],
      f: 0.08,
      cooldown: 14,
      cap: 3,
      growth: 1.15,
      sunscald: 2,
    }, // [events]
    heat_wave: { arrivals: 1.6 }, // [events; weather-driven]
    moss_tip: {
      every: [18, 30] satisfies [number, number],
      cap: 6,
      now: 0.5,
      late: 0.3,
      wrong: 0.2,
      doze: 0.3,
      dozeDays: 7,
      lateDays: 7,
    }, // [giant]
    // [A] the vine itself stays the director's story event (these odds and window: as a lane delight it came a third as often);
    // once it has sprouted, the lane puts a quiet ✦ over it on its own odds (patch.js volunteer_look)
    volunteer_vine: {
      window: ["Jun 1", "Jun 20"] satisfies [string, string],
      chance: 0.35,
      shiny: 0.3,
      ripe: "Oct 1",
    }, // [patch]
    twin_fruit: { chance: 0.08, pot: 1.06, stress: 2 }, // [giant]
    mutation: { white: 0.004, stripe: 0.002 }, // [genetics]
    // weekend chances are per 60 s of selling day (season.js scales them by the day's real length). With 80 s days the
    // season's caps and cooldowns bound the count, so a few open up to keep ~0.6+ notables a weekend minute (§14):
    // the goat 20% a day and 3 a season (was 15%, 2), Big Tom 14% every other day (was 10%, 3 days), lost joeys 10% (was 8%)
    goat: {
      fromWeekend: 2,
      after: 660,
      rate: 0.2,
      cooldown: 3,
      capSeason: 3,
      eatTicks: 15,
      taps: 3,
      hop: 4,
    }, // [season] Y1: after the pins lesson
    skunk_startle: {
      cooldownTicks: 60,
      radius: 4,
      ticks: 30,
      foghornTaps: 3,
      foghornSeconds: 5,
    }, // [season]
    lost_joey: {
      rate: 0.1,
      cooldown: 1,
      cap: 3,
      barkSeconds: 3,
      findTicks: 60,
      family: 25,
      everyone: 5,
      buzz: 0.1,
      lessonTicks: 120,
    }, // [season]
    // 1 per 600 fruit (design 400): the same ~1 a season (27% of seasons none) from the bigger rows of the economy pass
    shiny: {
      perFruit: 600,
      cooldown: 5,
      capSeason: 3,
      kidGrab: 0.2,
      sellMul: 10,
      displayBuzz: 0.1,
      displaySat: 5,
      auction: [150, 600] satisfies [number, number], // [patch]
      months: ["Sep", "Oct"],
      kinds: {
        sphere: 150,
        heart: 250,
        smiley: 200,
        twins: 350,
        beak: 450,
        weighmaster: 600,
      },
    }, // auction $ by kind
    golden_hour: {
      from: 900,
      to: 990,
      f: 0.3,
      chance: 0.65,
      sat: 8,
      photoSat: 15,
      viralMul: 1.5,
    }, // [season] (design 50%: §14's weekend pace)
    viral: { chance: 0.3, capWeekend: 1, arrivals: 1.35, buzz: 0.35 }, // [season]
    pea_soup: { f: 0.85, arrivals: 0.65, linger: 1.2, sat: 3 }, // [season]
    big_tom_backfire: { rate: 0.14, cooldown: 2, arrivals: 1.15 }, // [season]
    runaway_pumpkin: {
      perHour: 0.02,
      cooldown: 1,
      tapSeconds: 5,
      price: 8,
      roll: [-1.5, 9.6] satisfies [number, number],
    }, // [season] Biscuit fetches it: no farmer trip
    // Y3 (design §3 table; §10 says Y2+): Y2's season already adds the morning card and two customer types
    // gawkTicks: the day's chance is spread over this many minutes with someone gawking (fewer stroll over to her now)
    toddler_giant: {
      fromYear: 3,
      est: 500,
      rate: 0.25,
      gawkTicks: 60,
      cooldown: 1,
      poseTicks: 20,
      sat: 20,
      buzz: 0.05,
      ignore: -5,
      window: 48,
    }, // [season]
    possum_carpool: { chance: 0.03 }, // [season]
    proposal: {
      fromYear: 2,
      R: 3.5,
      chance: 0.2,
      ticks: 30,
      dR: 0.1,
      window: 60,
    }, // [season]
    heist_scouts: { fromYear: 2, interest: 0.5 }, // [weighoff]
    dez_wanders: { rate: 0.08, from: 600, to: 900 }, // [season]
    old_timer: { perWeekend: 1 }, // [season]
    parking_lot_offer: {
      date: "Sep 15",
      until: "Sep 30",
      below: 0.6,
      lot: 40,
      price: 200,
      maxLots: 3,
    }, // [patch]
    decorator_order: {
      fromYear: 3,
      date: "Sep 5",
      chance: 0.5,
      n: 40,
      due: "Oct 9",
      mul: 1.3,
      failR: -0.1,
    }, // [season]
    dedication: { talks: 10 }, // [giant]
    thanks: { odds: 60, seconds: 0.6 }, // [giant]
  },
  toys: { weighmasterStop: 10, foghornTaps: 3 },
};
