// [A] visitors (plan §3.2, §3.3). Year-1 effects are cosmetic or bounded (rulings R5, R16): no giant visits and no row hurt
// in year 1; the possum's shield only helps. cap/cooldown per year [year 1, years 2+] where they differ.
export const mischief = {
  // the camera's close frame on a ✦ tap (rulings R4: FRAMES.visit): world units that fit across the screen, by visitor
  look: {
    fit: 12,
    biscuit_dig: 9,
    otter_look: 7,
    skunk_shade: 9,
    whale: 18,
    volunteer_look: 14,
    pamela: 13,
  },
  dig: { months: ["Apr", "May"], rate: 0.025, dryF: 0.6 }, // he digs on a dry morning (f < dryF); years 2+ now and then
  // fog visitors: pea soup or rain; she stays until Marlene lifts (f < liftF), 2-6 days; a coat you haven't met is newCoat
  // times likelier; she naps by the giant (sail down, giant at vines or later) or in a planted row's damp aisle
  seal: {
    f: 0.82,
    rate: 0.1,
    rateRain: 0.2,
    cooldown: 20,
    cap: [2, 3],
    stay: [2, 6] satisfies [number, number],
    liftF: 0.6,
    newCoat: 3,
  },
  otter: { f: 0.6, months: ["Apr", "May", "Jun"], rate: 0.02 },
  // a grey-day visitor in a planted row (the buggiest one); once bugs are unlocked her joeys herd them off: the row's bugs
  // shrink a day while she rests and no cluster starts there for shieldDays. Years 2+: a bubble, rest or the pouch (coupon $).
  possum: {
    f: 0.45,
    rate: 0.07,
    bugsMul: 2,
    cooldown: 18,
    cap: [2, 3],
    stay: 4,
    shrink: 0.15,
    shieldDays: 10,
    coupon: 20,
  },
  // a heat day (or f < f) with the sail up; they leave when the heat breaks; startled, the corner is skunked for 7 days
  skunks: { rate: 0.12, f: 0.1, cooldown: 10, cap: 2, skunkedDays: 7 },
  // year 1 before the honey lesson: a look-only swarm on the scarecrow, the first f < clearF morning after sulkDays of f >= sulkF
  swarm: {
    sulkDays: 3,
    sulkF: 0.75,
    clearF: 0.4,
    months: ["Jun", "Jul", "Aug", "Sep"],
  },
  // Pamela hops the fence on sunny days (f < f): from Jun 6 in year 1 (her first escape is slot C, into the bramble), May 1
  // later. cooldown [days, days after a visit of fullDays or more]; cap a year [Y1, Y2, Y3+]; she stays up to maxDays.
  // Each bramble day clears lumpsPerDay of the row's lumps (render) and takes discountPerDay off its shop price (capped).
  // Years 2+ only: rows (hurt rowHurt a day), the giant's leaves (a scuff) and the drift from the bramble into a planted
  // neighbour. beeChase: on a bee day with the hives at least beeFull of their cap, the bees send her home on day 1.
  pamela: {
    from: ["Jun 6", "May 1"],
    f: 0.45,
    rate: 0.15,
    cooldown: [12, 18] satisfies [number, number],
    fullDays: 3,
    cap: [3, 4, 5],
    maxDays: 4,
    lumpsPerDay: 3,
    weights: { bramble: 3, rowFlowers: 2, rowVines: 1.5, giant: 1, washing: 1 },
    rowHurt: 0.06,
    drift: 0.2,
    discountPerDay: 50,
    discountCap: 300,
    beeChase: 0.3,
    beeFull: 0.67,
  },
};
