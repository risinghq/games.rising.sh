// ------------------------------------------------------------ [foundation] the moments queue (plan §2.1, rulings R2)
// Every chatter-class moment (a delight's arrival, a First, a sowing day, a tally, a receipt, a note) waits here for a quiet
// window: 12 s of 1x clock (story.chatterGap1x) clear of lessons and of each other. Higher prio goes first, ties oldest
// first; a moment that can't find a window in maxWaitDays game days is dropped (its drop handler may file it silently).
export const moments = {
  maxWaitDays: 3,
  toastsPerPass: 2,                             // low-salience toasts never take a window; at most this many a day
  receiptWaitDays: 4,                           // a receipt waits this long for its window
  prio: { delight: 50, first: 40, sowing: 40, tape: 30, note: 30, receipt: 20, tally: 10, tip: 0, toast: 0 },
};
