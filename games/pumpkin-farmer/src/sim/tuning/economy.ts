// ------------------------------------------------------------ §9 economy, shop and hires
export const economy = {
  startCash: 800,
  loan: { below: 150, amount: 500, repay: 0.2,  // Gran's cookie tin: at the year's close, under $150 becomes $500
    broke: 40, midAmount: 300, midGap: 14,     // mid-season: under $40 at dawn (no seed packet), Gran lends $300, at most fortnightly
    warn: 120 },                               // "Tin's getting light" under $120, once per dip (it re-arms over $180)
  bills: { base: 400, perRow: 75 },                // the farm's bills, paid as the year closes: base + perRow x tilled rows
  revenueCats: ['pumpkins', 'weekday', 'honey', 'tips', 'shiny'], // "next season's revenue" repays the loan
  botReserve: 300,                              // bots shop down to next spring's costs (springCosts) plus this slack
  botRunning: { base: 150, perRow: 110, perPlot: 350 }, // next spring's costs: seed, water, sprays a row; feed a giant plot
  // §14 year-1 net from the patch and the season (ledger net less weigh-off prizes); prizes land on top ($100-2,700).
  // novice: re-pinned with the Planting Table (rulings R16): the novice now plans by tapping random weekend chips; measured
  // $856 over 100 seeds, +-25% (docs/balance-report.md)
  y1Net: { diligent: [1500, 2800], novice: [640, 1070] },
  oneTimeTotal: 13560, recurringTotal: 2050,    // the whole catalogue (§9 money curve)
};
