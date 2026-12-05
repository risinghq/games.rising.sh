import type { ShopRow } from "./types.js";

// from: first year the item is in effect (it appears in the winter before that year)
export const shop = {
  row5: { tab: "hardware", price: 800, from: 2 },
  row6: { tab: "hardware", price: 1200, from: 3, needs: "row5" },
  row7: { tab: "hardware", price: 1800, from: 4, needs: "row6" },
  wagons: { tab: "hardware", price: 200, from: 2, max: 2, add: 4, base: 6 },
  loft: { tab: "hardware", price: 700, from: 2 },
  irrigation: { tab: "hardware", price: 800, from: 2, below: 0.35 },
  tape: { tab: "hardware", price: 60, from: 2, noise: 0.002 },
  hive: { tab: "hardware", price: 250, from: 2, max: 2 },
  shadeMotor: { tab: "hardware", price: 450, from: 2 },
  compost: {
    tab: "hardware",
    price: 300,
    from: 2,
    per: "year",
    yield: 1.08,
    spawn: 0.8,
  },
  gravel: { tab: "hardware", price: 900, from: 3, spaces: 4 }, // spaces: the season reads T.season.parking.gravel
  soaker: { tab: "grange", price: 600, from: 3 },
  plot2: { tab: "grange", price: 2000, from: 3 },
  ring: { tab: "hardware", price: 1500, from: 3, risk: 0.003 },
  floodlights: { tab: "hardware", price: 450, from: 3 },
  // billboard $400 a year (design $600) [integration]: at $600 it lost ~$290 a year on a farm whose field sells out, and
  // the one-way road had cost the crowd builds (Operator, Showman) ~4% of their weekend sales, so the Grower was best
  // in 51 of 100 seeds (limit 50). With the beach lot at +4 the phone's crowd has room for it (Y4 4.4% over 16, limit 5%).
  billboard: { tab: "kqsc", price: 400, from: 3, per: "year", arrivals: 1.15 },
  cables: { tab: "grange", price: 1000, from: 4, earlyDays: 7, pot: 1.03 },
  clubdb: { tab: "grange", price: 400, from: 4 },
  // radio $100 a weekend (design $150): the field, not the crowd, runs out from Y2, so at $150 a spot lost money on every
  // weekend for every build, the Showman included (-$45 on W1, a full field, was the best case; -$200 on the big ones).
  // At $100 a spot on a full field pays a little; one on a weekend that sells out still loses: advertise what you can sell.
  radio: {
    tab: "kqsc",
    price: 100,
    from: 2,
    per: "weekend",
    where: "october",
    arrivals: 1.15,
  },
  // shuttle $60 a day (design $100): at $100 the heat-wave levers lost money even on the days they are for
  shuttle: {
    tab: "kqsc",
    price: 60,
    from: 2,
    per: "day",
    where: "october",
    share: 0.27,
    from11: 660,
  }, // polish: 0.25
  forklift: {
    tab: "prep",
    price: 200,
    from: 2,
    per: "use",
    where: "grow",
    risk: 0.003,
  },
} satisfies Record<string, ShopRow>;
