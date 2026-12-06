// Tips, goals and the lines that nudge the player along.
import type { Lapse } from "../../types.js";

export const GUIDANCE = {
  // Old Moss's cryptic tips, built from real hidden state (design §10 moss_tip). Some are a week late; some are wrong.
  tips: {
    tense: [
      "She's tense... tight as a drum. Ease her... ease...",
      "Her skin is humming. Not a happy hum... zzz.",
    ],
    easy: [
      "She's loose as a sock. Happy girl... zzz.",
      "Easy breathing out there. Easy... easy...",
    ],
    tenseLate: [
      "Should've eased off last week. Could've. Would've. Pumpkin.",
      "Last week she was a drum. Bang. Bang... zzz.",
    ],
    easyLate: ["Last week she was happy. Was. Is? Who knows... zzz."],
    dense: [
      "Heavy bones on that one. Heavy bones...",
      "She's packing it in. Solid. Like a good bread.",
    ],
    airy: [
      "She's... airy. Like a cloud with opinions.",
      "Hollow-ish. Fluffy. Don't tell her I said.",
    ],
    ritual: {
      talk: "She likes a chat... they all like a chat... every week...",
      hat: "Your grandpa never took that hat off at dawn. Never...",
      moon: "Full moon babies... grow like rumours... zzz.",
      radio: "She hums along to the radio. I swear she hums...",
      secret: "Don't tell Edna. Numbers out loud... jinx a pumpkin... zzz.",
    },
    rowEarly:
      "Row {row}'s early... soft before the second weekend... cut them into the barn... zzz.",
    rowLate: "Row {row}'s late... green on weigh-off day... zzz.",
    doze: "... zzz.",
    dozeEnd: "...where was I. Oh yes:",
  },
  // Next-up goals from the §3 year-1 table
  goals: {
    seed: "Start Grandpa's seed in the giant corner",
    marlene: "Tap the fog chip to see the forecast",
    water: "Pick a water setting for the giant",
    kelp: "Turn on kelp tea, or don't",
    plant: "Plant your first row (tap the patch)",
    plantLate: "Plant a row by Jul 10, or October has nothing to sell",
    patchWater: "Water the patch",
    bugs: "Squish the bugs on row {row}",
    measure: "Measure your giant",
    shade: "Raise the shade before the heat",
    creak: "She's creaking. Ease off, or ride it?",
    honey: "Collect honey",
    rituals: "Talk to your giant (press and hold)",
    barn: "Cut {n} {Variety} from row {row} before they go soft",
    ringUp: "Ring up the queue",
    wants: "Help the fox who can't find her pumpkin",
    restock: "Restock row {row}, the emptiest",
    wagons: "Fetch the stray wagons",
    route46: "Open the beach lot before the road jams",
    pins: "Find the joey!",
    heave: "HEAVE on the beat",
    carve: "Carve her, then pick next year's seed",
    pickSeed: "Pick next year's seed (the Seeds tab, after the Crier)",
  },
  rituals: {
    talk: ["You're doing great.", "Think heavy thoughts.", "Marlene says hi."],
    radio: ["shanties", "smooth jazz", "The Vine Borers"],
  },
  toys: {
    foghorn: "BWAAAMP",
    foghorn3: "Somewhere, a skunk is very startled.",
    boat: "toot toot",
    scarecrow: "The scarecrow tips his hat.",
    biscuit: "Biscuit rolls over.",
    hives: "bzzz",
  },
  // the graceful line when a Next-up goal's moment passes (goalLapse): [speaker, line], a toast line, or false. Voice
  // rules (§11): <= 110 characters.
  lapse: {
    marlene: [
      "hal",
      "The forecast lives on the fog chip, Cove. Tap it any morning. Awooo!",
    ],
    water: ["gran", "Normal it is, then. Normal's fine, sweet pea."],
    kelp: [
      "moss",
      "No kelp, then. She'll manage... most of 'em manage... zzz.",
    ],
    plant: [
      "gran",
      "No rows this year? The giant will have to carry us, sweet pea.",
    ],
    patchWater: "The Water button is always there when the ring runs low.",
    bugs: ["gran", "The bugs moved on. They always come back, mind."],
    measure: [
      "edna",
      "No number? Then the *Crier* prints 'about yay big'. Measure her any time.",
    ],
    shade: [
      "hal",
      "Heat's broken, Cove! Next heat wave, up goes the sail. Awooo!",
    ],
    creak: false,
    honey: "The bees will keep it. Collect honey any time at the Hives.",
    rituals: ["moss", "She'll be there when you want a chat... zzz."],
    barn: [
      "gran",
      "The barn's there whenever a row won't last to Saturday, sweet pea.",
    ],
    ringUp: ["gran", "I rang 'em all up myself. Slowly. Your turn tomorrow."],
    wants: [
      "gran",
      "The fox made do. Next time, tap the [?] over their heads.",
    ],
    restock: [
      "gran",
      "I'll bring some out overnight. Tomorrow, try Barn, then Restock.",
    ],
    wagons: ["dez", "I'll... get the wagons. Later. Probably."],
    route46: ["hal", "Next heat wave, open that beach lot early, Cove. Awooo!"],
    pins: false,
    milk: ["moss", "The dust settled... for now... zzz."],
    rotate: [
      "gran",
      "She's settled her bottom now. Next year, turn her early.",
    ],
  } satisfies Record<string, Lapse>,
};
