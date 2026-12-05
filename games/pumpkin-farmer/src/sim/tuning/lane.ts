import type { SlotKey } from "../state.js";

// ------------------------------------------------------------ growing-year tracks (plan §7.1, as amended by the rulings)
// Skeletons with starting values. Each track owns its section and re-fits it; Wave 2 items (rulings R1) are left out.
// [A] the delight lane (plan §3.1; rulings R0, R4, R10): a surprise with a ✦ pin, caused by the farm's state, spaced on its own
// cadence and kept 12 s of 1x clear of lessons (the moments queue). Year 1 has five guaranteed slots (about one delight per
// 60-75 s of 1x clock Apr-Jul with the caused ones inside the gap). gap1x: since the last delight or notable; slotGap1x: a
// slot's own (shorter) gap; pity: rates x pityMul after this long without a surprise; novelty: x 0.5 per sighting in the
// last two years; share: no id over max(floor, ceil(max x max(of, the year's delights))); pinLife1x: a ✦ pin's life, then
// its "left alone" outcome; slotHold1x: a random delight keeps clear of a year-1 slot due within this long (its pin or its
// visit would block the slot); fallbacks: how often a year one id may be a slot's fallback (the otter, rulings R4).
export const lane = {
  // (slotGap1x is short: a heat wave's or Quarter Sun Day's toast the day before mustn't cost a slot its window; random
  // delights already keep slotHold1x clear of a slot, so two surprises in 60 s is the most it allows, rulings R10)
  // Years 2+: surprises (delights + notables) 0.5-0.8 a 1x minute while growing (rulings R10), and none of the months
  // under 0.4. The notables make ~0.5 of it, mostly from July (heat, Quarter Sun Day...), so the lane's long gap fills
  // the spring, which has none; first1x: the spring's first visitor waits this long (April isn't all of it). Measured
  // 0.79 (0.24 delights) over 40 farms' years 2-3 with no other track's moments (tests/balance/foundation.test.js).
  gap1x: { y1: 35, later: 135 },
  slotGap1x: 10,
  pity1x: { y1: 75, later: 200 },
  first1x: 40,
  pityMul: 3,
  novelty: 0.5,
  surprises: [0.5, 0.8], // years 2+: delights + notables a 1x minute while growing (rulings R10)
  share: { max: 0.2, floor: 2, of: 10 },
  pinLife1x: 30,
  slotHold1x: 30,
  crowd1x: 60, // rulings R10, year 1: at most two surprises (delights + notables) in any crowd1x
  // the regulars wear off slower than the rest (their bubbles are years 2+'s decisions: Pamela's menu, the possum's pouch)
  regulars: { pamela: 0.85, possum_nap: 0.85 },
  slotYield: 30, // a slot goes before waiting moments below this prio (T.moments.prio: tips, tallies, receipts)
  // a slot waits for its cause this share of its window; after that its first quiet day takes the fallback (a sowing day
  // can close the rest of a June window without notice: the watering lesson then says it's coming any day). Slot C waits
  // least: Pamela's first escape doesn't wait for the sun (plan §6.2: "slot C aside"); June is Marlene's month anyway.
  patience: { all: 0.5, C: 0 },
  // The summer windows are wider than plan §7.1's because the lessons around them move with the farm (the dawn, the
  // cull ten days after she sets, the bug lesson's forced cluster) and each closes 12 s of 1x on either side of it; a
  // slot fires on its first quiet day whose cause holds, and its fallback on its last chance (events.js slotPass: the
  // window's last day, its patience out, or the window about to close). F ends Jul 28: Jul 29 is 10.8 s before the Vine
  // Crawl (Aug 1). A fallback is never an id already seen this year (rulings R4, R19), so F, whose Pamela came in C,
  // lists the July weathers' visitors: sun, pea soup, a bee day after a sulk, then a clear day's whale as the fallback
  // (the owlets that held this slot are Wave 2).
  y1: {
    slots: {
      // [first day, last day], ids in order; the last id is the fallback (fired without its weather precondition)
      A: [["Apr 7", "Apr 12"], ["biscuit_dig"]],
      B: [
        ["Apr 24", "Apr 25"],
        ["seal_haulout", "otter_look"],
      ],
      C: [["Jun 8", "Jun 16"], ["pamela"]],
      E: [["Jul 3", "Jul 14"], ["possum_nap"]],
      F: [
        ["Jul 17", "Jul 28"],
        ["pamela", "seal_haulout", "swarm_look", "whale"],
      ],
    } satisfies Record<SlotKey, [[string, string], string[]]>,
  },
};
