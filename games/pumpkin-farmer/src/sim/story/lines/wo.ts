// The wo pool.

// [weighoff slice] the weigh-off (design §8): the Mayor emcees, the Weighmaster weighs, everyone else heckles
export const WO = {
  // a spectator by the scale, on every weigh-in; 'gurt' (very, in the West Country) for the biggest of the day
  spectator: {
    big: "That's a big pumpkin.",
    gurt: "That's a GURT big pumpkin!",
  },
  eve: {
    later: [
      "Big day tomorrow. Sleep... sleep is for pumpkins... zzz.",
      "Weigh-off eve. She's ready. Are you? I'm not. zzz.",
      "Quiet night. Good. Quiet's good... what was that?",
    ],
    uneasy: ["I hear... giggling? In the corn. Get the flashlight, kid."],
  },
  watch: {
    intro: [
      "Raccoons! Eyes in the corn, after your girl.",
      "Flash the light on every pair you see. Quick, quick... zzz.",
    ],
    goal: "Flash your light at the eyes",
    clean: "Not a scratch on {name}. The raccoons have gone home to sulk.",
    scratches:
      "{n} little scratches on {name}. The judges will notice. She was very brave.",
    mustache:
      "Oh, sweet pea. Somebody painted a mustache on {name}. It's... a good mustache.",
    biscuit: "Biscuit barks at the first pair. Good dog.",
    flood: "The floodlights catch every other pair.",
    mavis: "Officer Mavis on duty. 'I wasn't asleep. I was *pretending*.'",
    nap: "Officer Mavis is asleep. Actually asleep.",
    caught: "Flash! A kit scampers off.",
    missed: "Too slow. Giggling, retreating.",
    title: "Night Watch",
    hint: "Tap the eyes before they blink out",
  },
  eveNote: {
    y1: "The night before the weigh-off. Somewhere in the corn, something giggles.",
    heist: "Something is moving in the corn.",
    quiet: "Big day tomorrow. The farm is very quiet.",
  },
  footprints:
    "Raccoon footprints all around {name} this morning. Tiny ones. Lots of them.",
  dawn: "Dawn. The trucks rumble in: giants on pallets, all along the north fence.",
  noShow:
    "Mavis sent word: Playin' Possum Pumpkins 'looked closed'. Nobody is sure what that means.",
  lindqvist:
    "Ingrid Lindqvist came over on the ferry. Everyone pretends not to stare.",
  noEntry:
    "No giant of yours on the scale this year. You can still cheer. Loudly.",
  gasp: "OOOOOH!",
  mayorOpen: [
    "Welcome back to the weigh-off! The scale is warm. The coffee is not.",
    "Growers, neighbours, raccoons: welcome! Today, we weigh. Tomorrow, we argue.",
    "Another year, another scale-tipping spectacular! I have written a speech. I will spare you.",
  ],
  wmOpen: [
    "I am still the Weighmaster. Proceed.",
    "Things will be weighed. Proceed.",
    "The scale is ready. I am always ready. Proceed.",
  ],
  lift: {
    call: "Neighbours, to the lifting ring! On my count. My count is HEAVE.",
    forklift:
      "The forklift beeps. It has been lightly sat on by the Weighmaster.",
    ring: "The lifting ring takes her weight. Smooth as a sermon.",
    mavis: "Mavis plays dead mid-lift. Extra heave!",
    chant: "HEAVE!",
  },
  heave: {
    perfect: "Textbook lift! The crowd applauds itself.",
    good: "Up and onto the scale. Nicely done.",
    scuff: "A scuff on the way up. The judges will spot it.",
    crack: "CRACK. Everyone heard it. Everyone pretends they didn't.",
  },
  pass: "PASS.",
  pretty: {
    open: "And now, the Prettiest! Judges, your cards, please.",
    guest: {
      moss: "Our guest judge: Old Moss! Somebody nudge him at the right moment.",
      vance:
        "Our guest judge: Augustus Vance, who will be looking at stems. Only stems.",
    },
    mustache:
      "Not eligible for Prettiest. The judges can't stop staring at the mustache.",
    quips: {
      mayor: {
        high: "Orange as a traffic cone.",
        mid: "A respectable orange.",
        low: "Is that... tan? Bold.",
      },
      edna: {
        high: "Tall and upright, like a good headline.",
        mid: "Solid. Page two.",
        low: "FLAT. Er. Flattish.",
      },
      sasha: {
        high: "Skin like latte foam.",
        mid: "A decent pour.",
        low: "A bit of a burnt roast.",
      },
      moss: {
        high: "She speaks to me. Nine and a half.",
        mid: "zzz... five.",
        low: "zzz... five.",
      },
      vance: {
        high: "Now THAT is a stem.",
        mid: "A stem is a stem.",
        low: "Rookie stem.",
      },
    },
    ribbons: ["Third", "Second", "First"],
  },
  heavy: "And now... the HEAVIEST! In order of their boasts, smallest first.",
  hoot: "Prof. Hoot insists on going last. By lantern. It is ten in the morning.",
  read: "Grower {Surname}. Entry: '{name}.' The chart says {chart} and... something. We shall see.",
  gag: {
    1: {
      name: "Definitely One Pumpkin",
      note: "A tarp. Under it: three pumpkins, standing very still. Disqualified.",
      headline: "THREE PUMPKINS UNDER A TARP",
    },
    2: {
      name: "Pumpkin (Round)",
      note: "A beach ball, painted orange. It bounced. Disqualified.",
      headline: "A BEACH BALL, PAINTED ORANGE",
    },
    3: {
      name: "Mr. Pumpkin, Esq.",
      note: "Three raccoons in a trench coat. It sneezed in three places. Disqualified.",
      headline: "THREE RACCOONS IN A TRENCH COAT",
    },
    4: {
      name: "Hollow Hal",
      note: "A hollow pumpkin. With a kit inside it. Waving. Disqualified.",
      headline: "A KIT IN A HOLLOW PUMPKIN",
    },
    legit:
      "It's... real. A real giant pumpkin. The raccoons look as surprised as anyone.",
  },
  dq: {
    tom: "It exploded. Big Tom says that should count extra.",
    any: "A crack to the cavity. EXHIBITION ONLY.",
  },
  giantNames: {
    vance: [
      "Old Faithful",
      "The Senator",
      "Sixteen-Twelve Jr.",
      "Steady Eddie",
    ],
    tom: ["The Big Tom", "Kaboom", "Bigger Tom", "Tom Thumb (Ironic)"],
    mavis: ["Sleepy Sue", "Dead Weight", "Possum Pie"],
    hoot: ["The Professor", "Midnight Oil", "Tall Order"],
    vale: ["Heirloom Honey", "Pumpkin Spice Era", "Golden Hour"],
    raccoons: ["Totally Legit", "Our Pumpkin", "Not Stolen"],
    lindqvist: ["Fjord", "The Ferry", "Northern Light"],
  },
  stamp: {
    heavy: "HEAVY",
    light: "LIGHT",
    chart: "CHART!",
    exhibition: "EXHIBITION ONLY",
    pass: "PASS",
    dq: "DISQUALIFIED",
    pb: "PERSONAL BEST",
    record: "COVE RECORD",
  },
  winner:
    "{who} takes the Heaviest with {w} pounds! Polite applause! Some impolite applause!",
  youWin:
    "And the Heaviest is... {name}! {w} pounds! Grandpa's scale has never been prouder.",
  seeds: "Six seeds of '{short}' will be saved. Folks are already asking.",
  shinyNames: {
    sphere: "perfect sphere",
    heart: "heart",
    smiley: "smiley scar",
    twins: "fused twins",
    beak: "Mayor's beak",
    weighmaster: "Weighmaster's face",
  },
  forklift: {
    title: "Forklift rental",
    eyebrow: "September prep",
    text: "Grange rents a forklift for weigh-off day. It's been sat on. Not by me.",
    rent: [
      "Rent it: ${price}",
      "Skips the HEAVE. A 0.3% chance of a bump.",
    ] satisfies [string, string],
    heave: [
      "We'll HEAVE",
      "Neighbours, a ring and four good beats. Free.",
    ] satisfies [string, string],
    rented: "Forklift booked for the weigh-off. It smells faintly of seal.",
  },
  crier: {
    second: {
      score: 48,
      text: "'{NAME}' TAKES SECOND AT {W} LB; GROWER ALREADY PLANNING NEXT YEAR",
    },
    third: {
      score: 38,
      text: "'{NAME}' THIRD AT {W} LB; 'A RIBBON IS A RIBBON,' SAYS GRAN",
    },
    pb: { score: 42, text: "PERSONAL BEST FOR {FARM}: '{NAME}' TIPS {W} LB" },
    vows: { score: 22, text: "{WHO} VOWS REVENGE" },
    exhibition: {
      score: 80,
      text: "HEARTBREAK AT {FARM}: '{NAME}' FAILS INSPECTION; GROWER SAYS 'I'M FINE' FOUR TIMES",
    },
    auction: {
      score: 40,
      text: "PUMPKIN SHAPED LIKE {KIND} FETCHES ${P} AT AUCTION",
    },
    raccoonEntry: { score: 20, text: "RACCOON ENTRY RULED '{DISGUISE}'" },
    scouts: {
      score: 6,
      text: "RACCOON KITS SEEN 'MEASURING' LOCAL GIANT; PARENTS CLAIM HOMEWORK",
    },
  },
};
