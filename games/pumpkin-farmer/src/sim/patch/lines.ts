// The patch voices (design §11): toasts, Gran, names.
import { own } from "../util.js";
import type { Said } from "../types.js";

// ------------------------------------------------------------ line pool (voices from design §11)
export const PATCH_LINES = {
  names: {
    classic: "Classic",
    mini: "Mini",
    white: "White",
    warty: "Warty",
    cinderella: "Cinderella",
    blue: "Blue",
  },
  full: {
    classic: "Cove Classic",
    mini: "Jack Be Little",
    white: "Lumina",
    warty: "Knucklehead",
    cinderella: "Cinderella",
    blue: "Jarrahdale",
  },
  loved: {
    classic: "Everyone. Pelicans adore them.",
    mini: "Every kid. Possum joeys, always.",
    white: "Foxes, raccoons and photo families.",
    warty: 'Coyotes, owls, skunks. Kids want "the weird one".',
    cinderella: "Foxes, photo families, decorators.",
    blue: "Beavers, owls and old-timers.",
  },
  gran: {
    plant2:
      "Tap a row. The bar shows when it would ripen. Orange on a weekend is money.",
    planned: "That's how I'd do it. Waves, sweet pea. Never all at once.",
    barn0:
      "A ripe pumpkin sells full price for about ten days. Then it goes soft and sells for half. Then it rots.",
    barn2:
      "Big ones first: a barn spot's worth more with a Classic in it. Minis keep fine in the field.",
    barnMissed:
      "Those went soft on the vine. Next ripe row, cut 'em before they turn, sweet pea.",
    bugs2: "Tap the bug pin, then squish fast. Quick paws make a combo.",
    replant: "Pull it up and start again? Costs seed again, sweet pea.",
  },
  // (line 2 points at the crates: a thirsty row loses days, and the days are October's)
  hal: {
    water2:
      "Thirsty rows lose days, and lost days slide your October crates. Water when the ring runs low. Awooo!",
  },
  mayor: {
    store1:
      "Hear ye! On October first your field becomes a store. Full rows sell. Bare rows... embarrass.",
    store2:
      "Row one faces the gate: your shop window, so to speak. First impressions! I say so into my pouch daily.",
  },
  edna: {
    y2: "NEW AT THE GRANGE: WHITE AND WARTY SEED. I mean, they're in stock. Lumina and Knucklehead.",
    y3: "CINDERELLA AND BLUE ARRIVE IN COVE. Seed, I mean. Blue keeps forever but must go in by June 5.",
    fad: "FAD WATCH: CITY WANTS {VARIETY}. We're {pct} percent sure. Roughly. Ish.",
    held: "FAD HOLDS: {VARIETY} STILL HOT. The city remains predictable. For now.",
    fizzled:
      "FAD FIZZLES: NOBODY WANTS {VARIETY}. We regret the headline. Slightly.",
    flipped: "FAD FLIPS: {VARIETY} OUT, {VIRAL} IN. Our sources say 'vibes'.",
  },
  moss: {
    mildew1:
      "White dust on the leaves... that's Marlene. Damp days. Damp... zzz.",
    mildew2:
      "Milk spray. Ten dollars a row. Don't ask me why milk. Nobody knows why milk.",
    mildew3: "Warty and Blue shrug it off... the others sulk.",
  },
  ladybug: "Go on, darlings. Row {row} is all yours.",
  raccoons: {
    title: "A whisper from a trench coat",
    text: "40 Classics a lot, $200, in your barn tomorrow. Folks might notice they're from the valley.",
  },
  toast: {
    planted: "Row {row} planted: {Variety}.",
    cantAfford: "Couldn't afford seed for row {row}. The plan's on hold.",
    thirsty: "The patch is thirsty. The leaves are drooping.",
    bugs: "Squash bugs on row {row}!",
    bugsGone: "The first cold night sent the squash bugs packing.",
    mildew: "Powdery mildew on row {row}.",
    ripe: "Row {row} is ripe! {Variety} in prime.",
    ripeWeekend: "Row {row} went prime right on a weekend. Nailed it.",
    cut: "{n} to the barn.",
    restock: "{n} restocked into row {row}.",
    honey: "+{n} jars of honey for the stand.",
    honeyFull: "The hives are full of honey.",
    honeyIntro: "The hives are full! Tap the jars to collect honey.",
    cleared: "Row {row} cleared! The bramble had a good run.",
    trucked: "The raccoons left {n} Classics at the barn door. Do not ask.",
    swarmHive: "The swarm moved in: a free hive! {n} hives now.",
    swarmJars: "No room for another hive, so the swarm paid rent: +{n} jars.",
    swarmGone: "The swarm drifted off over the ridge.",
    shinyLost: "The shiny on row {row} went soft. Marlene giveth...",
    shinyGone: "Somebody bought your shiny without noticing.",
    volunteerRipe: "The {spot} pumpkin is ripe. Go and get it.",
    volunteer: "Harvested the {spot} pumpkin. Into the barn it goes.",
    soldShiny: "Sold to a collector for {amt}.",
    displayShiny: "On display at the stand. Folks are already pointing.",
    auctionShiny: "Saved for the weigh-off auction.",
  },
  swarm: {
    scarecrow:
      "Your bees have moved onto the scarecrow's head. He seems fine with it.",
    sail: "Your bees have moved onto the shade sail. It's a bee sail now.",
    cupola: "Your bees have moved into the barn cupola. Very stately of them.",
    giantStem:
      "Your bees have settled on {name}'s stem. She's being very brave about it.",
    weighmasterHat:
      "Your bees have landed on the Weighmaster's hat. He has not reacted.",
  },
  spots: {
    barnRoof: "barn-roof",
    dockEnd: "dock",
    lighthouse: "lighthouse",
    maze: "corn-maze",
  },
  vine: {
    barnRoof: "A pumpkin is growing on the barn roof. Nobody planted it.",
    dockEnd:
      "A pumpkin vine is growing off the end of the dock. Nobody planted it.",
    lighthouse:
      "A pumpkin is growing under the lighthouse. The keeper denies everything.",
    maze: "A pumpkin vine is growing in the corn maze. It seems to know the way out.",
  },
  shiny: {
    title: "A shiny!",
    sphere: "A perfectly round pumpkin. Mathematicians have been informed.",
    heart: "A heart-shaped pumpkin. Mayor Pouch is weeping into his pouch.",
    smiley: "A pumpkin with a scar like a smile. It seems happy here.",
    twins: "Two pumpkins fused at the hip. Double the gourd.",
    beak: "A pumpkin shaped exactly like the Mayor's beak. He has been informed.",
    weighmaster: "A pumpkin with the Weighmaster's face. Unimpressed, somehow.",
    sell: "Sell it now",
    sellSub: "A collector pays {amt}, today",
    display: "Display it at the stand",
    displaySub: "Buzz every day; folks at the stand smile",
    auction: "Auction it at the weigh-off",
    auctionSub: "{lo} to {hi}, depending on the bidding",
  },
  report: {
    head: "Row {row} · {Variety} · planted {planted}",
    ripe: " · ripe {ripe}",
    sold: " · sold {sold}/{set}",
    // when fruit moved through the barn (October restocks), "sold 171/82" would be nonsense: say where it went
    grew: " · grew {set} · sold {sold} here",
    restockedIn: ", with restocks from the barn",
    cutTo: ", the rest to the barn",
    soft: "{soft} went soft {when}. Try planting ~{days} days later, or cut to the barn.",
    green: "{green} never ripened. Plant by about {by}.",
    soldOut: "Sold out {when}. Folks wanted {unmet} more.",
    bugs: "Bugs cost about {lost} fruit. Squish early.",
    dry: "Thirsty days cost about {lost} fruit.",
    mildew: "Mildew cost about {lost} fruit. Milk spray, or Warty and Blue.",
    goat: "The goat cost about {lost} fruit.",
    good: "Nicely timed.",
    rested: "Row {row} · rested this year.",
  },
  goals: { milk: "Spray row {row} with milk" },
  // ---------------------------------------------------------- [B] the Planting Table and the October crates (plan §8)
  // The May 20 lesson (Gran, an intro), then her chalk on the Table itself: she teaches rows 1 and 2 and hands over.
  plan: [
    "Seed's come. Let's plan October now, before it's planting weather.",
    "A weekend wants about fifty big ones. A Classic row gives a hundred. One row of minis does the lot.",
  ],
  table: {
    row1: "Row 1, up front: Classics for the first weekend. Slide the bar onto W1.",
    row1b: "See W1's big side fill? That's October. Plant it, sweet pea.",
    row2: "Minis. Kids want one each. One row does the month if it's ripe for two weekends.",
    handover: "Rows 3 and 4 are yours. Fill the crates. W4's the big one.",
    bare: "W{n}'s looking bare. You've till Jul 10 to fix it. I'll nag.",
    askBig: "W{n}'s short of big ones. A Classic for W{n} would do it.",
    askSmall: "W{n} needs minis. Kids riot, sweet pea. Ask me how I know.",
    askNone: "Nothing to fix. Go and have a biscuit.",
    clock: "Clock stopped · Gran's put the kettle on",
  },
  goalPlan: "Plan October (tap the patch)",
  goalCrates: "Fill October's crates (rows 3 and 4)",
  goalPlanLate: "Plan a row by Jul 10, or October has nothing to sell",
  lapsePlan: [
    "gran",
    "No rows this year? The giant will have to carry us, sweet pea.",
  ] satisfies Said,
  // sowing days (a moment each: one beat with Grandpa's note and the First that rides it, rulings R2)
  window: "Planting window's open. Row {r} goes in {date}.",
  windowNone: "Planting window's open. Plan a row by Jul 10.",
  sown: "Row {r}'s in: {Variety}s, ripe for {targets}. ${seed}.",
  sownMany: "Rows {rs} are in, ripe for {targets}. ${seed}.",
  sownLate: "Row {r} went in on {date}: {Variety}s, ripe for {targets}.",
  // the crates: a level word each; a slip names its weekend, its cause and its lever (rulings R9)
  level: ["empty", "thin", "good", "full"],
  slip: {
    dry: "W{n} slipping: the patch is thirsty. Row {r} lost {d}.",
    bugs: "W{n} slipping: bugs on row {r}. Squish them.",
    mildew: "W{n} slipping: mildew on row {r}. Milk spray.",
  },
  fabThirsty: "THIRSTY · W{n}",
  // Gran's tally speaks only when a crate's level moved since the last one, and always names a lever (rulings R9)
  tally: {
    head: "Sunday tally: W1 {l1}, W2 {l2}, W3 {l3}, W4 {l4}.",
    dry: "Row {r}'s been thirsty, and W{n} felt it. Water when the ring runs low.",
    bugs: "Row {r}'s bugs ate into W{n}. Squish 'em young, sweet pea.",
    mildew: "Mildew on row {r} cost W{n}. Milk spray. Don't ask me why milk.",
    fog: "Marlene's sulk cost W{n} a few days. Keep the rows watered and they'll catch up.",
    late: "W{n}'s short. Row {r} isn't in yet: aim it at W{n}.",
    back: "W{n}'s back on track. The water did it.",
    set: "W{n} filled up: row {r} set {k}. Keep 'em watered till they ripen, sweet pea.",
    sun: "A sunny week, and W{n} filled up. Keep the water coming.",
  },
  // row milestones: low-salience toasts (year 1 says them all; years 2+ only a thin set)
  milestone: {
    flower: "Row {r}'s in flower. Bees work clear days.",
    set: "Row {r} set {n} {Variety}s. W{w}'s crate is real now.",
    setNone: "Row {r} set {n} {Variety}s.",
    bees: " +{m} from the bees.",
    thin: "Row {r} set thin: {n} {Variety}s. The fog dawns, probably.",
  },
  // honey after the lesson (rulings R4): Gran shelves it weekly in year 1; from year 2 the hives ask once a week
  honey: { shelved: "Gran shelved {n} jar{s} of honey for the stand." },
  // years 2+: Gran opens the Table on Apr 20 with last October in one line (rulings R13; the Seed Letter's par is Wave 2)
  letter: {
    ranOut: "Last October W{n} ran out of {kind} by Sunday.",
    soft: "Last October {k} went soft before W{n}.",
    both: "Last October W{n} ran out of {kind}, and {k} went soft before W{m}.",
    fine: "Last October went about right. Same again, only better, sweet pea.",
    plan: "The Table's out. My usual's on it if you're busy, sweet pea.",
    lapse: "No plan? I've put my usual in. Don't make that face.",
    big: "big ones",
    small: "minis",
    goal: "Plan October (tap the patch)",
  },
  // the safety net (rulings R14): the last sowing day, one tap
  safety: {
    title: "Last sowing day",
    text: "Row {r}'s empty. {Variety}s in it? One tap.",
    yes: "{Variety}s in it · ${seed}",
    yesSub: "Sown this morning, ripe for {targets}",
    no: "Leave it empty",
    noSub: "It rests till next year",
  },
};
export const vname = (v: string | null | undefined) =>
  v ? (own(PATCH_LINES.names, v) ?? v) : "";
