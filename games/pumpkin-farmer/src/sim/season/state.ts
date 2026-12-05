// Fresh season state: the day, the year's totals and the season itself.
import { PLACES } from "../layout.js";
import { round3 } from "../util.js";
import type { State } from "../types.js";
import type { Season, SeasonDay, SeasonTotals } from "../state.js";
import { S } from "./ctx.js";
import { FARMER_SPOTS } from "./paths.js";

// ------------------------------------------------------------ state
export function freshDay(s: State): SeasonDay {
  return {
    d: s.clock.day,
    rStart: round3(s.rep.R),
    n: 0,
    sched: [],
    ptr: 0,
    arrived: 0,
    served: 0,
    byYou: 0,
    turned: 0,
    walkoffs: 0,
    queued: 0,
    halSkipped: 0,
    rev: 0,
    byV: {},
    tips: 0,
    honey: 0,
    starsSum: 0,
    starsN: 0,
    photo5: 0,
    low: 0,
    best: null,
    firstBad: false,
    golden: false,
    acts: 0,
    maxRush: 0,
    howl: 0,
    howlAt: -999,
    fetches: 0,
    rafts: 0,
    soldOut: [],
  };
}
export function freshTotals(s: State): SeasonTotals {
  return {
    families: 0,
    served: 0,
    turned: 0,
    walkoffs: 0,
    weekday: { families: 0, amt: 0 },
    revenue: 0,
    byV: {},
    tips: 0,
    honey: 0,
    starsSum: 0,
    starsN: 0,
    rStart: round3(s.rep.R),
    buzzPeak: s.rep.buzz || 0,
    goatAte: 0,
    uturnDays: 0,
    bind: { supply: 0, checkout: 0, wagons: 0, parking: 0, road: 0 },
    acts: [],
    conc: [],
    fetched: 0,
    rushTips: 0,
    rafts: 0,
    raftDays: 0,
    why: {},
    starsHist: [0, 0, 0, 0, 0],
  };
}
export function freshSeason(s: State): Season {
  const p = FARMER_SPOTS.stand;
  return {
    families: [],
    queue: [],
    seq: 0,
    cars: [],
    carSeq: 0,
    fogSeq: 0,
    farmer: {
      x: PLACES.farmhome.x,
      z: PLACES.farmhome.z,
      heading: 0,
      target: null,
      busy: false,
      at: null,
      tasks: [],
      path: [],
      pi: 0,
      carry: null,
      home: p,
      since: 0,
    },
    parking: {
      used: 0,
      cap: S.parking.y1,
      main: 0,
      beach: 0,
      beachOpen: false,
    },
    road: { q: 0, turned: 0, cars: [] },
    wagons: { total: S.wagons.y1, free: S.wagons.y1, strays: [] },
    gran: { t: 0, direct: false },
    dez: { t: 0, away: false },
    you: { buffer: 0, rush: 0, last: -99, auto: 0 },
    tier: "fair",
    shuttleOn: false,
    radioW: -1,
    halUntil: -1,
    golden: false,
    puffs: [],
    goat: null,
    runaway: null,
    whale: null,
    closed: {},
    reviews: [],
    next: { viral: -1, backfire: -1 },
    viralW: -1,
    oldTimerW: -1,
    decorator: null,
    panic: null,
    day: freshDay(s),
    totals: freshTotals(s),
    acts: [],
    bea: 0,
    census: { on: 0, gawk: 0, possums: 0, want: 0 },
  };
}
export const families = (s: State) => s.season?.families || [];
export const famById = (s: State, id: number | null | undefined) =>
  s.season.families.find((f) => f.id === id);
