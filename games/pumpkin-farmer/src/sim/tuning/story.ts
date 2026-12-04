
// ------------------------------------------------------------ §3, §5.3 onboarding and story
export const story = {
  introGap1x: 25,                               // no two intros less than 25 s of 1x clock apart
  chatterGap1x: 12,                             // Old Moss's tips keep this far from an intro, before and after
  lapseWait: 3,                                 // days a lapsing goal waits for a quiet moment to say its line
  maxY1Beats: 26,
  laterYearSpacingDays: 6,                      // Y2+ intros: no two in the same 6 game days
  lineMax: 110, linesPerCard: 3,                // voice rules (§11)
  y1: {                                         // §3 year-1 schedule (triggers; owning slices read these)
    // Every date keeps the 25 s intro gap from the one before it at 1x (design §3 table): kelp May 19 (1:36, so planting
    // is Jun 1 at 2:02), and September's three at exactly 25 s: Crier Sep 1 (7:33), rituals Sep 11, barn Sep 21. Honey
    // (a toast, not an intro) fills the quiet week between Edna's tape and Hal's heat warning, not the busy late August.
    // The growing-year plan (plan §4.1) re-dates some of these. One key per line so each owner changes only its own:
    // the owner moves its beat to the new key or value and deletes the old one in the same commit.
    seed: 'Apr 1', marlene: 'Apr 18',
    moving: 'May 1',                            // [C] Moving Day: Gran's card, three mornings by Hal's forecast (was water May 6)
    kelp: 'Jun 5',                              // [C] Old Moss's first visit: kelp tea (was May 19)
    plant: 'May 20',                            // [B] the Planting Table: plan October before the sowing window (Jun 1)
    // [B] the watering lesson follows the first sowing: the first dry morning (M < below) from afterSow days after it,
    // forced (Hal's "dry week") at forceAfterSow, so it always lands while the first row is young
    patchWater: { below: 0.35, afterSow: 5, forceAfterSow: 8 },
    pollinate: 'Jul 1', cullAfterSet: 10, bugs: 'Jul 20',
    crawl: 'Aug 1',                             // [C] the Vine Crawl: the first tape, in public (was Edna's measure lesson)
    shade: 'Aug 10',
    creak: { after: 'Aug 10', practice: 'Aug 25' }, honey: 'Aug 5', crier: 'Sep 1', rituals: 'Sep 11', barn: 'Sep 21',
    ringUp: 'Oct 3', wants: 'Oct 4', restock: 'Oct 10', wagons: 'Oct 11', route46: 'Oct 17', pins: 'Oct 18',
    granStock: 12,                              // Gran's "own little patch" if the barn is empty at the restock intro
  },
  y2plus: { seedLetter: 'Apr 20' },             // [B] years 2+: Gran opens the Table with last October's crates (rulings R13)
  receiptGapDays: 7,                            // a receipt (the consequence of a choice, said later) at most once a week
  loanCrierScore: 25,
};
