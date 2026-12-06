// The season pool.
import { T } from "../../tuning.js";

// [season slice] October at the stand (design §7, §10, §11). Reviews state their dominant cause in species voice:
// reviewsSp[species][cause] (the species' voice, about half the time) or reviewsBy[cause]; season.js avoids recent repeats.
export const SEASON = {
  open: [
    "October first! Your field is now a store. A store with dirt. Wonderful.",
    "Gran minds the stand on weekdays. Weekends, the whole valley comes over the ridge. Weekends are yours.",
  ],
  gate: "By the power vested in me by absolutely nobody: the season is OPEN! Families, form an orderly line.",
  ringUp2:
    "Tap RING UP while folks wait. Quick paws make a Rush, and Rushes make tips.",
  wants2:
    "Tap the [?] over her head. Fetch one from the barn if we have it, or offer her something we do.",
  restock2:
    "Tap Barn, then Restock. Your wagon brings twelve out to the emptiest row.",
  wagons2:
    "Uh. Tap the wagon pins and walk 'em back? Folks buying two big ones need a wagon. I think.",
  route46b:
    "Your Lot station's open: the beach lot, Gran on traffic, or phone me and I'll say you're full. Awooo!",
  joey2:
    "He hides when he's nervous. Or bored. Or it's Tuesday. Follow the dog!",
  y2morning:
    "New this year: a price board, a shuttle from town and radio spots. Set 'em over coffee. Awooo!",
  y2types:
    "Picky ones this year, sweet pea. Seekers want full rows. Old-timers want 1987.",
  y3panic:
    "Halloween panic! Folks who forgot a pumpkin will buy anything. Even the squishy ones.",
  weekday: "{day}: Gran sold to {fam} for {amt}. 'Builds character.'",
  weekdayNone: "{day}: a quiet day. Gran read the paper at the till.",
  howl50: [
    "Backed up past the artichokes! Awooo!",
    "Route 46 is a parking lot, folks. A slow, foggy parking lot.",
  ],
  howl50clear: [
    "Backed up past the artichokes! Awooo!",
    "Route 46 is a parking lot, folks. A hot, shiny, honking parking lot.",
  ],
  howl75: [
    "To the ridge! Awooo!",
    "Brake lights all the way to the valley! Somebody open a beach! Awooo!",
  ],
  uturn: "A car gave up on Route 46 and turned around.",
  halFull:
    "On KQSC: 'The patch is FULL, folks. Come back after lunch.' Fewer cars for a while.",
  granDirect: "Gran's out on Route 46 with a clipboard and a whistle.",
  granBack: "Gran's back at the till. 'Somebody honked. I remember faces.'",
  beachOpen: "Beach lot open: four more spaces, some sand in the hubcaps.",
  beachClosed: "Beach lot closed.",
  shuttle: "The shuttle runs from town today.",
  radio: "Hal is talking you up on KQSC all weekend.",
  fetched: "Fetched from the barn! The kids are hopping.",
  tryYes: "'{variety}? ...Fine.' Sold, with a smile.",
  tryNo: "'It isn't {want}.' They'll keep looking.",
  noBarn: "The barn ran out of {variety}.",
  loadEmpty: "The barn is empty. Nothing to load.",
  strayBack: "Wagon back in the corral.",
  playDead:
    "A possum mom keeled over in the line. Ring her up and she will gasp awake.",
  walkoff: "A family of {many} gave up on the line.",
  noWagon: "No wagons left in the corral.",
  kidShiny:
    "A kid grabbed the shiny on row {row}. Sold as a plain pumpkin. Nobody noticed.",
  soldOut: "Row {row} is picked clean.",
  goatShoo: [
    "Shoo! Pamela hops a row over.",
    "Mehh. Pamela relocates. Slightly.",
  ],
  goatGone: "Pamela goes home. She ate {n}. She regrets nothing.",
  joeyFound:
    "Found him! Pip was by the {spot}, playing dead. Mom is crying. Everyone is crying.",
  joeyMissed: "Mom found Pip by the {spot}, playing dead. 'He does this.'",
  runawaySaved: "Biscuit caught it! Sold to a grateful pelican for $8.",
  runawaySplash: "Splash. A pelican fished it out and kept it.",
  toddlerPose: "'THAT ONE!' Photo taken. Somebody will frame it.",
  toddlerIgnored: "The toddler did not get a photo. The toddler has notes.",
  proposal:
    "A fox couple in row {row}. One of them is kneeling. Tap to give them the row.",
  proposalGiven:
    "Row {row} is theirs for half an hour. Everyone pretends not to look.",
  dezBack: "Dez is back at the register. 'I was... inventorying the hay.'",
  whaleGo: "Half the patch runs to the bluff to see the whale.",
  whaleBack: "Everybody wanders back, glowing. Whales do that.",
  viralNext: "The internet is coming over the ridge tomorrow.",
  foghornHowl: "The coyote pups howl back at the foghorn.",
  foghornBark:
    "The harbor seals bark back at the foghorn. They think it is a very large seal.",
  foghornBoth:
    "Coyote pups howling, harbor seals barking. The foghorn has never felt so heard.",
  raft: "Two sea otter families are holding paws in the rows so nobody drifts off.",
  skunkPuff: "A green puff over by row {row}. Everybody gives it room.",
  carpool:
    "Is that... four joeys? And the other mom is playing dead in a wagon.",
  oldTimer: [
    "This is nothing like '87.",
    "Back in '87 the pumpkins were bigger. So was the fog.",
    "'87 had a goat too. Better goat.",
  ],
  oldTimerRecord: "Okay, this is a little like '87.",
  decorator: {
    eyebrow: "Hotel Marlene",
    title: "An order from the lobby",
    text: "The lobby must be 'aggressively autumnal.' Forty {Variety} by Friday, Oct 9, at 1.3 times the price.",
    yes: "Take the order",
    yesSub: "40 {Variety} from your barn by Oct 9",
    no: "Politely decline",
    noSub: "The lobby will cope",
  },
  decoratorDone:
    "Hotel Marlene took 40 {Variety} for {amt}. The lobby is now aggressively autumnal.",
  decoratorFail:
    "Hotel Marlene's lobby is only mildly autumnal. They have told everyone.",
  panic: {
    eyebrow: "Friday, Oct 30",
    title: "Halloween Panic Night",
    text: "{n} families who forgot a pumpkin. They bought {sold}, soft ones too, for {amt}.",
    none: "{n} families who forgot a pumpkin. The field was bare. They took photos of the bare field.",
    ok: "Happy Halloween",
  },
  evening: {
    title: "{day} · closing time",
    best: "Best moment",
    tomorrow: "Tomorrow",
    weighoff: "Tomorrow: the weigh-off.",
    ok: "Close up",
  },
  moments: {
    joey: "Pip turned up by the {spot}. Mom says he was fine.",
    rush: "Rush ×{n} at the till.",
    golden: "Golden hour over the patch.",
    viral: "A fox's video of your patch went viral.",
    fetch: "You sprinted to the barn for a family of {many}.",
    goat: "Pamela the goat ate {n}.",
    whale: "A whale off the bluff. Everybody ran.",
    proposal: "She said yes. In row {row}.",
    soldOut: "Row {row} sold out by noon.",
    traffic: "Route 46 backed up to the ridge.",
    toddler: "A toddler posed with your giant. 'THAT ONE.'",
    raft: "Two otter families shopped holding paws.",
  },
  morning: {
    title: "{day} morning",
    tiers: {
      bargain: ["Bargain", "x0.85 · old-timers love it"],
      fair: ["Fair", "List price"],
      premium: ["Premium", "x1.25 · some will walk"],
    },
    shuttle: [
      "Shuttle from town",
      `$${T.shop.shuttle.price} today · a quarter skip the lot`,
    ],
    radio: [
      "Radio spot on KQSC",
      `$${T.shop.radio.price} this weekend · more families`,
    ],
    radioOn: "On air all weekend",
    open: "Open the gate",
  },
  // Review pools (design §7 reviews ticker). season.js picks a line nobody has posted recently.
  reviewsBy: {
    adult: [
      "Found exactly the one I wanted. Round, orange, slightly judgmental. Perfect.",
      "Carried our pumpkin like a baby. It was heavier than the baby.",
      "Carried it to the car like a newborn. Strapped it in like one too.",
      "This pumpkin has better posture than me. Bringing it home anyway.",
      "Picked the one that looked back at me. Felt right.",
      "Found the pumpkin of my dreams in row two. My dreams are very specific.",
      "Big, round, a little lopsided. Like all the best things.",
      "Knocked on it like a door. It sounded like home.",
      "Named it before we reached the stand. We are a family of six now.",
      "Ideal heft. Ideal stem. Ideal everything. I may frame the receipt.",
      "Our pumpkin rode home in the front seat. The kids rode in the back.",
      "Best pumpkin of my life, and I have had a long, pumpkin-filled life.",
    ],
    kids: [
      "Both kids got a mini. Nobody cried. That never happens.",
      "Two minis, two happy kits. Retiring from parenting on a high.",
      "The kids each got a tiny pumpkin and named them both Gerald.",
      "Minis for both kids. They have not put them down. Bath time will be interesting.",
      "My two have been whispering to their minis since lunch. Should I be worried?",
      "Kids got minis. I got eleven minutes of total silence. Priceless.",
      "One mini each, no squabbles. Is this farm magic? Probably fog-related.",
      "The little ones carried their minis like eggs. Very serious. Very cute.",
      "Tiny pumpkins for tiny hands. The kids felt enormous. Ten out of ten.",
    ],
    full: [
      "Rows so full it looked like a painting. A painting you can buy.",
      "Full rows, full hearts, full trunk.",
      "Every row stocked to the brim. Like a pumpkin sea, but dry.",
      "So many pumpkins I forgot what I came for. Then I remembered: pumpkins.",
      "The patch was bursting. Felt like walking into a harvest postcard.",
      "Never seen a patch this full. It looked proud of itself.",
      "Full rows, short walk, happy family. That is the whole review.",
    ],
    variety: [
      "So many kinds! We stood in the aisle and argued for twenty minutes. Best day.",
      "Warty ones, pale ones, flat ones. A pumpkin for every personality in our family.",
      "Came for orange, discovered there are other colours. Life changed.",
      "Every row a different pumpkin. Like a library, but you can carve the books.",
      "We bought one of each kind. We have no room in the car. No regrets.",
      "Variety is the spice of life. Pumpkin is the spice of variety. Lovely farm.",
    ],
    fetch: [
      "They'd run out, so the farmer RAN to the barn for one. Ran.",
      "Farmer sprinted to the barn for us. Five stars for cardio.",
      "Asked for one they did not have out. The farmer was gone and back in a blink.",
      "The farmer fetched ours from the barn at full gallop. Felt like royalty.",
      "Watched the farmer run to the barn just for us. The dog ran too. Teamwork.",
      "Personal pumpkin delivery, by sprint. Never had service like it.",
    ],
    suggested: [
      "Came for one kind, left with another. The farmer was right. Don't tell my mother.",
      "Farmer talked me into a different pumpkin. I now love it more than my car.",
      "Took the farmer’s suggestion. Turns out I am a warty pumpkin person. Who knew?",
      "Didn't get my usual. Got a better one. Growth is hard but good.",
      "The farmer recommended this one like a fine wine. It tastes like... pumpkin. Great.",
    ],
    golden: [
      "Golden hour over the pumpkins. I took 400 photos. I posted 399.",
      "The fog lifted and everything went gold. My phone nearly melted.",
      "Sun came out for exactly forty minutes. We were there for all of them.",
      "Golden light, orange pumpkins, my kids actually smiling. Framed it already.",
      "Marlene stepped out and the whole patch glowed. Stunning. Do not tell Marlene.",
    ],
    joey: [
      "Lost a joey, found a joey, cried in a hay bale. Would visit again.",
      "Somebody found our little one in two minutes flat. The dog helped. Bless that dog.",
      "Brief panic, happy ending, free hug from a stranger. Great farm.",
      "Our youngest wandered off. The farmer brought him back with a mini. Spoiled now.",
    ],
    fort: [
      "Kids climbed the hay fort for an hour. I sat down for an hour. Bliss.",
      "The hay fort is a kid magnet. I got to finish a whole thought.",
      "Kids came home with hay in places hay should not go. They loved it.",
      "The hay fort kept my two busy long enough for me to pick a pumpkin. Genius.",
    ],
    maze: [
      "Lost the kids in the corn maze for fifteen minutes. Highly recommend.",
      "The corn maze ate us. We were spat out an hour later, happier.",
      "Found the exit of the maze by following a confident chicken. No regrets.",
      "Corn maze was just hard enough to be fun and just easy enough to leave.",
    ],
    gawk: [
      "Saw the giant. It's bigger than our car. Possibly bigger than our house.",
      "The giant pumpkin in the corner has its own sign. And its own fans. I am one.",
      "Stood by the giant for ten minutes. It did not do anything. Still riveted.",
      "That giant pumpkin could crush a canoe. I would trust it with my life.",
      "Kids asked if the giant pumpkin was a house. Honestly, not a bad idea.",
    ],
    cosy: [
      "Foggy and cosy. Couldn't see the barn. Didn't need to.",
      "Thick fog, warm cider smell, pumpkins appearing out of nowhere. Magical.",
      "Couldn’t see past row three. Felt like the patch went on forever.",
      "Grey, damp and perfect. This is what autumn is supposed to feel like.",
    ],
    bargain: [
      "Prices like it is still 1987. Bless this farm.",
      "Cheap enough that I bought a spare. And a spare for the spare.",
      "Paid so little I checked the receipt twice. Then bought more.",
      "Bargain prices. My wallet and I are still friends.",
    ],
    shiny: [
      "There is a pumpkin on display shaped like a FACE. I laughed so hard.",
      "Saw a perfectly round pumpkin on display. Like a planet. Moved me.",
      "They had a heart-shaped pumpkin by the stand. I got emotional. Twice.",
      "The odd pumpkin by the stand looks like somebody I know. Will not say who.",
    ],
    wait: [
      "Waited so long in line I aged a season.",
      "The line moved at the speed of fog.",
      "By the time we reached the front, the pumpkin had grown.",
      "Long wait. Read a whole leaflet about squash bugs. I know too much now.",
      "Queue was so slow my kids learned to whistle. Both of them. Badly.",
      "Lovely farm, glacial line. Bring a snack. Bring two.",
      "I have been in shorter lines for the ferry.",
    ],
    unmet: [
      "Wanted one particular pumpkin. Did not get one particular pumpkin.",
      "Lovely farm. Nothing I came for.",
      "Came for a pumpkin I had in mind. That pumpkin remains in my mind.",
      "They had everything except the thing. You know the thing.",
      "Searched every row for my pumpkin. My pumpkin is out there somewhere.",
      "Left empty-pawed. The fog was nice, though.",
      "Not quite what I wanted. Not quite what anyone wanted, judging by the faces.",
    ],
    kidsMiss: [
      "No minis left. The kids staged a sit-in. I joined them.",
      "Out of minis. Two small faces fell so far they hit the ground.",
      "No tiny pumpkins for the tiny people. The ride home was very quiet.",
      "Kids wanted minis. Kids got a talk about disappointment. Thanks, I guess.",
      "Minis sold out. My kits are drafting a strongly worded drawing.",
    ],
    thin: [
      "Rows looked a bit picked over. Like a sale rack, but outside.",
      "Slim pickings. Found a good one eventually, under a leaf, sulking.",
      "The patch looked tired. So did we, after searching it.",
      "Half the rows were bare dirt. Very nice dirt, though.",
      "Picked over by the time we got there. The early bird gets the pumpkin.",
    ],
    noWagon: [
      "No wagons. Carried two pumpkins to the car. My arms are a memory now.",
      "Every wagon taken. I carried ours like a sack of very round potatoes.",
      "No wagon free. My back has filed a complaint.",
      "Hauled our pumpkins by paw. Skipped the gym this week. And next week.",
    ],
    beach: [
      "Parked on the beach. Sand in the hubcaps, sand in my soul.",
      "Overflow parking on the sand. Nice view. Sandy shoes. Fair trade.",
      "Parked by the waves. The car smells like seaweed now. Not mad about it.",
    ],
    trucked: [
      "These came from the valley. I can tell.",
      "Something about these pumpkins says “highway”. Not local. I know my pumpkins.",
      "Tasted the air. These were trucked in. Still bought one. Still suspicious.",
    ],
    premium: [
      "Fancy prices for a field. I paid. I grumbled. I paid.",
      "Premium pumpkin prices. Premium pumpkin, to be fair. Still winced.",
      "Expensive, but the pumpkin is lovely. My wallet is in the fog somewhere.",
      "Cost more than my hat. My hat is not round or orange, so fine.",
    ],
    playDead: [
      "Waited so long I played dead in line. Woke up at the register. Efficient, actually.",
      "Line was so slow I keeled over for a bit. Nobody minded. Lovely people.",
    ],
    walkoff: [
      "Never reached the front of the line. Left with nothing but feelings.",
      "Gave up on the line. Took a picture of a pumpkin instead. It is not the same.",
      "We left before we paid. Not on purpose. The line just never ended.",
      "Queued, waited, sighed, went home. The pumpkins looked nice from a distance.",
    ],
    first: [
      "First row was bare as a plucked owl. Not much of a welcome.",
      "Walked in to empty front rows. Thought we had the wrong day.",
      "The rows by the gate were bare. Had to hike for a pumpkin. Earned it, I suppose.",
    ],
    soft: [
      "Got a squishy one at half price. It is fine. It is a vibe.",
      "Bought a soft pumpkin, cheap. It sags a little. So do I.",
      "Half-price softie. Carving it tonight before it carves itself.",
    ],
    toddler: [
      "Our toddler posed with the giant. 'THAT ONE.' Framing it.",
      "Toddler tried to adopt the giant pumpkin. The farmer let her hug it. Tears of joy.",
      "Our little one pointed at the giant and refused to leave. Made her whole year.",
    ],
  },
  // species voices: used about half the time (else the general pool) so a species never says the same thing all day
  reviewsSp: {
    possum: {
      kids: [
        "Both joeys got minis. I played dead in the hay for twenty minutes. Bliss.",
        "Joeys each got a mini and rode home on my back holding them. Heavy. Happy.",
      ],
      wait: [
        "Waited so long I played dead twice. Once on purpose.",
        "The line was long. I lay down in it. Nobody stepped on me. Five-star manners.",
      ],
      joey: [
        "Lost Pip for a minute. He was playing dead by the hay. Of course he was.",
        "Pip went missing again. Found him in a wagon, asleep. Classic Pip.",
      ],
      cosy: ["Fog so thick I took a nap standing up. Wonderful afternoon."],
      adult: [
        "Carried my pumpkin, two joeys and a snack. Possum mothers can do anything.",
      ],
    },
    skunk: {
      wait: [
        "Waited so long my stripe faded.",
        "Long line. I stayed calm. Everyone near me stayed very, very calm.",
      ],
      full: [
        "Calm, full rows. Nobody startled me. Rare.",
        "Plenty of pumpkins, plenty of space. Nobody got sprayed. A good day for all.",
      ],
      cosy: [
        "Fog, quiet, no sudden noises. Skunk heaven.",
        "Muffled, foggy, peaceful. My tail stayed down the whole visit.",
      ],
      kids: [
        "Kits walked single file to the minis and back. Proudest moment of my life.",
      ],
    },
    raccoon: {
      shiny: [
        "A SHINY pumpkin. I wanted to wash it. I was not allowed to wash it.",
      ],
      fort: [
        "Kits went up the hay fort and I went up after them. Worth it.",
        "Climbed the hay fort. Climbed the fence. Climbed a stack of crates. Great farm.",
      ],
      adult: [
        "Got the white one. Gleams like a hubcap. Mine now.",
        "White pumpkin, pale as the moon. Washed it in the trough. They let me. Love.",
      ],
      unmet: ["No white ones left. I checked the bins too. Professionally."],
    },
    beaver: {
      thin: [
        "Rows looked a bit thin. Tipped anyway. I'm a beaver, not a monster.",
      ],
      full: [
        "Rows packed tight as a good dam. Tipped generously.",
        "Neat rows, sturdy stems, honest work. Left a tip and a compliment.",
      ],
      trucked: ["These came from the valley. I can tell. I can ALWAYS tell."],
      gawk: [
        "Measured the giant with my tail. Would not fit in my lodge. Respect.",
      ],
    },
    coyote: {
      adult: [
        "Got the warty one. Looks like my uncle. Awooo.",
        "Warty, bumpy, magnificent. Howled at it in the car. It approved.",
      ],
      wait: ["Line so long I howled at it. It did not move."],
      kids: [
        "Pups got minis and howled the whole way home. Neighbours have notes. Worth it.",
      ],
    },
    fox: {
      golden: [
        "The light at golden hour. The pumpkins. My tail. Iconic.",
        "Golden hour, perfect pumpkin, my good side. The algorithm will be pleased.",
      ],
      variety: [
        "This patch is giving heirloom. This patch is giving everything.",
      ],
      thin: ["Rows too bare for the photos. Posted a sunset instead."],
      full: ["Every row camera-ready. Took 212 photos of one aisle. No notes."],
    },
    owl: {
      cosy: [
        "Came at dusk, as one does. Fog, lanterns, pumpkins. Who could ask for more? Who indeed.",
      ],
      unmet: ["Who sells out before dusk? WHO?"],
      variety: [
        "A fine selection of blue and warty specimens. Studied them at length. Bought two.",
      ],
    },
    pelican: {
      adult: [
        "Pouch full. Heart full. Orange as a traffic cone.",
        "Carried my pumpkin home in my pouch. Did not drop it once. Mostly.",
      ],
      beach: ["Parked on the beach. Felt like home. Five stars for the sand."],
      noWagon: ["Wagon? I have a pouch. Nobody asked."],
      kids: [
        "Chicks each got a mini. Fit three in my pouch for the ride home. Snug.",
      ],
    },
    otter: {
      raft: [
        "Met another otter mom in row two. Held paws the whole visit so we would not drift. Lovely.",
        "Rafted up with the Kelpwoods by the minis. Pups compared pumpkins. Mine won.",
      ],
      kids: [
        "Pup got a mini and held it on her tummy all the way home. Would not let go. Same.",
      ],
      adult: [
        "Knocked on every one with my lucky rock. This one knocked back.",
        "Kept my pumpkin in my armpit pouch. Do not ask.",
      ],
      wait: [
        "Long line. Floated on my back in it. Pup napped. Not bad, actually.",
      ],
    },
    seal: {
      sea: [
        "Swam in, flumped up the beach. No parking. No Route 46. Why does anyone drive?",
        "Hauled out on the sand for an hour first. Then pumpkins. Then another hour on the sand.",
        "Nosed my pumpkin all the way down the beach. It floats! Nobody tells you it floats.",
      ],
      adult: [
        "Got the blue one. Matches my spots. We are basically twins.",
        "Round and grey-blue, like a seal with a stem. Perfect.",
      ],
      wait: [
        "Long line, but I was lying down anyway. I am always lying down anyway.",
      ],
      cosy: [
        "Foggy, damp, a foghorn to bark at. Felt like home.",
        "Barked back at the foghorn. It barked first. Great day.",
      ],
      kids: [
        "Pups got minis and rolled them down the beach with their noses. Into the sea. On purpose.",
      ],
      thin: [
        "Rows looked thin. My big cousin from Año Nuevo would be unimpressed. He always is.",
      ],
    },
  },
  // a species line that names a variety is only said by a family that took one home (else the general line for the
  // cause): the first family of the game is a raccoon who buys a Classic, in a year with no White pumpkins
  reviewsSpNeed: {
    "raccoon.adult": "white",
    "coyote.adult": "warty",
    "seal.adult": "blue",
  },
};
