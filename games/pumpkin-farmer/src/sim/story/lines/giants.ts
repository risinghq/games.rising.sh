// The giant pumpkin: its cards, names and genetics.

export const GIANTS = {
  // [giant slice] the giant pumpkin (design §6, §10, §11 voices). {name} is her name, {lb}/{est} numbers.
  giant: {
    feedOff: "The feed tin is empty. Feed is off until there's money for it.",
    feedBack: "Money in the tin again: {feed} is back on.",
    feedName: {
      kelp: "kelp tea",
      fish: "fish emulsion",
      both: "kelp and fish",
    },
    autoStart:
      "I started Grandpa's seed for you, sweet pea. Couldn't stand watching the tin.",
    germFail: "That one didn't wake up. The backup did. Always start two.",
    flowerTomorrow:
      "First female flower's open. Tomorrow at dawn... we choose.",
    cullTomorrow:
      "Three on the vine. Tomorrow you keep one. Pick a name while you sleep on it.",
    fish: "Fish emulsion... smells like the bottom of the cove. They love it. So do skunks... zzz.",
    rotate:
      "Turn her a quarter, gentle, before she settles her bottom. Earlier's safer, sweet pea.",
    plot2:
      "Two corners, two girls. Sib 'em, or keep the better line. Your grandpa never could choose.",
    practiceHealed: "There. She's quiet. This time... zzz.",
    healed: "{name} has gone quiet. Phew.",
    blowout: "She's gone... the one that got away... I'm sorry, kid.",
    crack: "A crack. She'll live. She'll be judged, but she'll live.",
    stemCrack: "A crack at the stem! {name} will sulk the rest of the year.",
    rotated: "{name} turned a quarter. Her good side is now her front side.",
    thirsty: "{name} looks thirsty.",
    swing: "Big gulp! Water that sudden triples her split risk for 3 days.",
    took: "She took! {father}.",
    noSet: "She didn't take. The next flower opens in three days.",
    bees: "The bees got there first. Open pollinated it is.",
    waited: "You wait for a clearer dawn. The flower waits too. Mostly.",
    meet: "Meet {name}.",
    twins: "Twins. Huh. My father had twins once. Once.",
    kelpTaken: "Free kelp tea for a week. Old Moss looks smug.",
    knock: "Listen to her.",
    tellCrier: "FRONT PAGE. Well. Page three. Thank you, grower.",
    keepSecret: "Mysterious. Readers LOVE mysterious. Readers hate mysterious.",
    treated: "Crack cleaned and sealed. Fingers crossed for the inspection.",
    softSpot:
      "The glowing line is a soft spot on {name}! Treat it, or ride it out.",
    softTreated: "Soft spot dried out and dusted. She looks relieved.",
    scald: "Sunscald on {name}. A pale patch where the sun got her.",
    noSeeds:
      "No seeds survived. The tin has a backup, and the Grange has opinions.",
    recordDays:
      "+{lb} lb a day since you last checked! {name}'s best stretch yet.",
    brow: {
      up: "One eyebrow went up. Up.",
      slight: "One eyebrow moved. Slightly.",
      none: "Neither eyebrow moved. Not even a little.",
    },
    mutationStripe:
      "STRIPED GIANT BAFFLES GRANGE; GROWER 'DIDN'T DO ANYTHING DIFFERENT'",
    goalSeed: "Start this year's giant seed",
    goalRotate: "Rotate her before day 25 (Care tab)",
  },
  // card text for the giant's decisions (§12: one-line consequences on each button)
  giantCards: {
    dawn: "Dawn in the giant corner",
    pollinateEyebrow: "Pollination · dawn {n} of {max}",
    fogDawn: "A fog dawn: flowers take about 7 times in 10.",
    clearDawn: "A clear dawn: flowers take about 9 times in 10.",
    open: ["Open", "Let the Cove's bees decide. Fresh blood, unknown father."],
    self: ["Self", "Her own pollen. Keeps the line. Inbreeds it too."],
    cross: ["{pack} pollen", "From your Grange pack. New blood."],
    sib: ["Sib", "Pollen from her sister in the other plot."],
    wait: [
      "Wait for a clearer dawn",
      "The flower holds a few days. The bees are impatient.",
    ],
    lastDawn: "Last dawn before the bees decide for you.",
    moon: {
      full: "Full moon tonight.",
      near: "The moon is {n} days from full.",
    },
    hatOn: "Grandpa's lucky hat: on",
    hatOff: "Grandpa's lucky hat: off",
    cull: "Keep one of three",
    cullEyebrow: "Cull and name",
    safe: [
      "The one at ninety degrees",
      "Sound and steady. Vance nods (he'll deny it).",
    ],
    stump: [
      "The one by the stump",
      "Grows bigger. Creaks more. Her stem suffers.",
    ],
    round: ["The round one", "Prettiest of the three. A touch smaller."],
    twinsC: ["The twins", "Heavier together. Riskier. Weirder."],
    nameIt: "Name her",
    reroll: "More names",
    crier: "The September Crier",
    crierEyebrow: "Edna Hootley · the Quarter Sun Crier",
    judges:
      "Judges this year: the Mayor loves colour, Edna loves tall, Sasha loves even skin.",
    tell: [
      "Tell the Crier: {est}",
      "Buzz all season. Folks come to gawk. So do raccoons.",
    ],
    secret: ["Keep it secret", "Bad luck to say it. Or so they say."],
    boast: "{who}: {est}",
    wontSay: "{who}: won't say",
  },
  giantNames: [
    "Big Earl",
    "The Duchess",
    "Auntie Ballast",
    "Moonpie",
    "Captain Heft",
    "Lady Marlene",
    "Gourd Almighty",
    "Squashzilla",
    "Sir Plumpsalot",
    "Chonkers",
    "Tiny",
    "Dale",
    "Kevin",
    "Marlene's Revenge",
    "Old Faithful",
    "The Bishop",
    "Sweet Pea",
  ],
  genetics: {
    inbred: "Selfed twice: these run small",
    mystery: "Mystery packet from the Parking Lot Patch",
    mossSeed: "Old Moss's porch seed",
  },
};
