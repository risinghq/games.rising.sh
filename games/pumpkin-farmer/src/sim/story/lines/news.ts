// The town paper: events, reviews and the Crier.

export const NEWS = {
  // director catalogue flavour (§10)
  events: {
    swarm:
      "Your bees have moved onto the scarecrow's head. He seems fine with it.",
    kelp: "Kelp on the beach! Old Moss swears by it. Old Moss swears by a lot of things.",
    whale: "Thar she blows! Hal is beside himself.",
    whaleLogged: "Whale logged. {n} in the logbook now.",
    quarter_sun: "Quarter Sun Day! Marlene's gone to Reno.",
    heat_wave:
      "It's a hundred and four in the valley and EVERYBODY is coming over the ridge!",
    volunteer_vine: "A pumpkin is growing on the barn roof. Nobody planted it.",
    record_day: "+{lb} lb since yesterday! {name}'s best day yet.",
    twin_fruit: "Twins! Joined at the hip. Heavy, risky, weird.",
    goat: "Pamela from next door is eating your inventory.",
    skunk_startle: "Everybody calm down. Especially the skunks.",
    lost_joey: "One of my joeys is gone! Pip! PIP!",
    shiny:
      "A pumpkin shaped exactly like the Mayor's beak. He has been informed.",
    golden_hour: "Marlene burned off. Golden hour!",
    viral: "A fox's video of your patch has 40,000 likes.",
    pea_soup: "Pea soup. You can't see the barn. Nobody minds.",
    big_tom_backfire: "BOOM. Big Tom's pumpkin cannon again.",
    runaway_pumpkin: "Runaway pumpkin!",
    toddler_giant: ["I WANT THAT ONE.", "Sweetie, that one has a name."],
    possum_carpool: "Is that... four joeys?",
    proposal: "She said yes! In row {row}!",
    heist_scouts: "Two raccoon kits were measuring {name}. 'For school.'",
    dez_wanders: "Dez is 'on break' in the hay fort.",
    old_timer: "This is nothing like '87.",
    old_timer_record: "Okay, this is a little like '87.",
    raccoon_entry: "Entry #7: 'Definitely One Pumpkin.'",
    parking_lot_offer: "Pumpkins. From... a farm. Don't ask which.",
    decorator_order: "The lobby must be 'aggressively autumnal.'",
    dedication:
      "This one goes out to {name}, from someone who loves her very much.",
    thanks: "...thanks",
  },
  reviews: {
    possum:
      "★★★★★ Both joeys got minis. I played dead in the hay for twenty minutes. Bliss.",
    skunk: "★★ Waited so long my stripe faded.",
    pelican: "★★★★ Pouch full. Heart full. Parking: sandy.",
    beaver:
      "★★★ Rows looked a bit thin. Tipped anyway. I'm a beaver, not a monster.",
    trucked: "These came from the valley. I can tell.",
  },
  // Year-end Crier headlines by trigger, with scores (§9). The top logged beat is the headline.
  crier: {
    record: {
      score: 100,
      text: "GRANDPA'S SCALE, VANCE'S RECORD: {NAME} TIPS {W} LB",
      alt: "OLD-TIMER: 'OKAY, THIS IS A LITTLE LIKE '87'",
    },
    doubleCrown: {
      score: 95,
      text: "{NAME} TAKES BOTH RIBBONS; WEIGHMASTER 'MILDLY AWARE'",
    },
    heaviest: {
      score: 85,
      text: "'{NAME}' TIPS SCALES AT {W} LB; WEIGHMASTER 'MILDLY ROUSED'",
    },
    heartbreak: {
      score: 80,
      text: "HEARTBREAK AT {FARM}: {NAME} SPLITS {N} DAYS BEFORE WEIGH-OFF; GROWER SAYS 'I'M FINE' FOUR TIMES",
    },
    mustache: { score: 70, text: "RACCOONS DEFACE GIANT; WEIGHMASTER UNMOVED" },
    prettiest: {
      score: 65,
      text: "'{NAME}' NAMED PRETTIEST; SASHA CALLS SKIN 'BASICALLY A FLAT WHITE'",
    },
    goat: { score: 60, text: "LOCAL GOAT EATS {N} PUMPKINS, SHOWS NO REMORSE" },
    viral: {
      score: 55,
      text: "FOX'S PATCH VIDEO HITS {K} LIKES; ROUTE 46 REGRETS EVERYTHING",
    },
    waste: {
      score: 50,
      text: "PUMPKINS GO SOFT AT {FARM}; LOCALS SAY 'PLANT LATER'",
    },
    soldOut: { score: 50, text: "{FARM} SELLS OUT BY NOON" },
    traffic: {
      score: 45,
      text: "ROUTE 46 BACKED UP TO THE RIDGE; DJ HOWLS FOR 40 MINUTES",
    },
    shiny: { score: 40, text: "PUMPKIN SHAPED LIKE MAYOR'S BEAK FETCHES ${P}" },
    joey: {
      score: 35,
      text: "JOEY FOUND IN ROW {R}; 'HE WAS FINE,' SAYS MOM, 'HE WAS PLAYING DEAD'",
    },
    whale: { score: 30, text: "WHALE EMPTIES PUMPKIN PATCH FOR AN HOUR" },
    loan: { score: 25, text: "LOCAL FARMER BORROWS FROM GRANDMA, AGAIN" },
    raccoonEntry: {
      score: 20,
      text: "RACCOON ENTRY RULED 'THREE PUMPKINS IN A TRENCH COAT'",
    },
    marlene: { score: 10, text: "MARLENE IN {X}% OF DAYS; LOCALS SHRUG" },
    mutation: {
      score: 0,
      text: "WHITE GIANT BAFFLES GRANGE; GROWER 'DIDN'T DO ANYTHING DIFFERENT'",
    },
  },
};
