// [D] pokes, Grandpa's notes, Firsts and the Next-stop chip
export const pokes = {
  idleSparkle: { afterS: 6, ms: 3000, until: 'Jun 1', waitMs: 8000 },   // year 1's April and May: the first idle sparkles a poke
                                                // target (waiting up to waitMs for a banner on screen to go)
  fetchOn: 3,                                   // Biscuit's third poke of a game day is a fetch
  digEvery: 8,                                  // Biscuit digs in the bramble at most once in this many game days
  burst: { n: 3, ms: 5000 },                    // three foghorns in five seconds is a burst (startles the visitors)
  // Grandpa's six notes from his old biscuit tin (plan §3.5, rulings R0, R15), each a few days before its system. A note
  // rides the first carrier that comes for it (`via`: from `from` on, or once `rows` rows are sown), at most one a day,
  // in order; failing that, Biscuit leaves it by the stand on the `by` morning (it waits porchWait days for a quiet
  // moment, then sits there as a pin until it's read). Note 1's `by` is the morning after track A's dig slot (Apr 7-12),
  // so the porch never beats the dog to the tin.
  notes: [
    { by: 'Apr 13', from: 'Apr 1', via: ['dig'] },        // 1: Biscuit's dig (track A's slot A) turns up the tin
    { by: 'Jun 16', rows: 1, via: ['sowing'] },            // 2: watering, on the first sowing day
    { by: 'Jun 28', rows: 2, via: ['sowing'] },            // 3: fog and the bees, before the dawn
    { by: 'Jul 18', rows: 4, via: ['sowing'] },            // 4: squash bugs, before the bug lesson
    { by: 'Aug 21', from: 'Aug 14', via: ['bottle'] },     // 5: creaks, in the otter's kelp (track A) or the kelp pin
    { by: 'Sep 15', from: 'Sep 1', via: ['bramble', 'fetch'] },   // 6: '87, before the weigh-off
  ],
  porchWait: 2,
};
