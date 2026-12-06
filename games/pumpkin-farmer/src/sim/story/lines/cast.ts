// Who speaks: the town and the family, one pool per voice.

export const CAST = {
  mayor: {
    welcome:
      "Welcome to Quarter Sun Cove! The sun shows up here about a quarter of the time.",
    // the new-farm intro's second step: Marlene is named as the fog while the 3D fog rolls in over the dock
    marlene:
      "The rest of the time, we have Marlene. Marlene is our fog: the marine layer, rolling in off the sea.",
    marlene2:
      "Locals talk about her like a neighbour. Speak of her and... ah. Here she comes now.",
    marleneHello: "Hello, Marlene!",
    marleneTag: "Marlene · the fog",
    who: "And you are...?",
    species:
      "A {species}! Splendid. We've been short on {species_pl} since the incident.",
    surname:
      "And the family name, for the official record? I keep the record in my pouch. Safest place in town.",
    farm: "What shall we paint on the stand? Your Gran favours '{farm}'. She favours a great many things.",
    open: "By the power vested in me by absolutely nobody, I declare this farm open! Mind the fog.",
    seasonOpens:
      "October first! Your field is now a store. A store with dirt. Wonderful.",
    weighoff:
      "Welcome to the weigh-off, the one day the Weighmaster is *not* the heaviest thing here. Allegedly.",
  },
  hal: {
    marlene: {
      Out: "Goooood morning, Cove! Fog report: Marlene's OUT, just {pct} percent. Sun on the pumpkins. Awooo!",
      Patchy:
        "Goooood morning, Cove! Fog report: Marlene's PATCHY, {pct} percent and making up her mind. Awooo!",
      In: "Goooood morning, Cove! Fog report: Marlene's IN, {pct} percent. Nothing grows fast in a sulk. Awooo!",
      Sulking:
        "Goooood morning, Cove! Fog report: Marlene's SULKING, {pct} percent. Nothing grows in a sulk. Awooo!",
      Heat: "Goooood morning, Cove! Fog report: Marlene's gone inland, {pct} percent, and it's HOT. Awooo!",
    },
    forecast:
      "That's Marlene, our fog. Gran wants a clear morning for moving day. My forecast's up top. Awooo!",
    heatTomorrow:
      "Heat over the hill tomorrow! Put a hat on anything you love.",
    heatToday:
      "It's a scorcher inland and Marlene packed her bags. Shade your sweethearts! Awooo!",
    heatSeason:
      "It's a hundred and four in the valley and EVERYBODY is coming over the ridge! Awooo!",
    watering:
      "Dry week ahead, Cove! If your leaves are drooping, that's not sadness. Probably.",
    wateringFog:
      "Marlene's in, but fog's no drink. Young vines are thirsty, Cove: drooping leaves mean water. Awooo!",
    shade: "Heat over the hill tomorrow! Put a hat on anything you love.",
    route46:
      "It's a hundred and four in the valley and EVERYBODY is coming over the ridge! Awooo!",
    peaSoup: "Visibility zero, vibes immaculate. Drive slow, Cove.",
    viral:
      "Your patch is on the INTERNET. The internet is coming. Over the ridge. Awooo.",
    howl50: "Backed up past the artichokes!",
    howl75: "To the ridge! Awooo!",
    dedication:
      "This one goes out to {name}, from someone who loves her very much.",
  },
  gran: {
    seed: [
      "Your grandpa grew an 1,147-pounder in that corner. Then he went sensible. Don't.",
      "Two seeds in the tin. Always start two, sweet pea. Pumpkins are like that.",
    ],
    water:
      "Normal's fine. Wetter grows faster. Wetter also splits. Ask me how I know.",
    plant:
      "Classics take about a hundred days and stay good about ten. Folks come in October. Do the math, or let me.",
    plantEarly:
      "Bit early, sweet pea. They'll be soft before anyone comes to buy. Sure?",
    bugs: "Squash bugs. Squish 'em. Yes, with your paws.",
    barn: "Anything that'd go soft before opening day, cut it now. The barn keeps 'em three times longer.",
    ringUp:
      "When they line up, ring 'em up. I'm slow on purpose. Builds character.",
    wants:
      "That fox wants a white one. We don't have white ones. Sell her a story.",
    restock:
      "Row {row} looks picked over. A full patch sells. Bring some out from the barn.",
    ownPatch:
      "Barn's empty? Here's twelve from my own little patch. Don't tell anyone.",
    shop: "Spend wisely. Or don't. I'll be in the kitchen.",
    loan: [
      "Cookie tin's got five hundred in it, sweet pea. Take it.",
      "Pay me back from the pumpkins. I'll know.",
    ],
    bills: "Farm bills paid: {amt}. Property tax, the truck, Biscuit's kibble.",
    loanMid: [
      "Heard your tin rattle from the kitchen. Three hundred, sweet pea. Kelp's not optional.",
      "Pay me back from the pumpkins. I'll know.",
    ],
    tinLow:
      "Tin's getting light: {amt} left. Kelp and water add up, sweet pea.",
  },
  moss: {
    kelp: "Kelp tea... from the cove. She'll drink it. They always drink it... zzz.",
    pollinate:
      "Dawn. Choose the father. The bees won't wait... they never... wear the hat...",
    creak: "She's... talking. Not nicely.",
    rituals:
      "Some growers sing to 'em. Some wear hats. Don't ask me if it works... it works... zzz.",
    eve: "Big day. Get some sleep. I hear... giggling?",
    carving:
      "Every grower carves the one they're proudest of. Or the one that got away.",
    hintRight:
      "Your girl wants shade on Thursday... Thursday... what's a Thursday...",
    hintLate: "Should've eased off last week. Could've. Would've. Pumpkin.",
    doze: "She's thirsty... no... thirsty for... zzz.",
    listen: "Listen to her.",
    mood: {
      normal: "Marlene seems... herself this year. Mostly.",
      fog: "Marlene's settling in. Bring a sweater... for the pumpkins.",
      vacation: "Marlene's got a suitcase out. Sun's coming... zzz.",
      wild: "Marlene's in a mood. A wild one. Hold onto your hat.",
    },
  },
  edna: {
    measure:
      "The *Crier* needs a NUMBER. Over the top, ground to ground. Then we argue about it.",
    crier:
      "Will you tell our readers your ESTIMATE? Some growers say it's bad luck. Our readers say it's news.",
  },
  vance: {
    cull: "Keep the one at ninety degrees to the vine, rookie. Not that I care.",
    beaten: "Enjoy it, rookie. My father grew sixteen-twelve on worse dirt.",
    heckle: "Lift with your tail, rookie!",
  },
  dez: {
    wagons:
      "Uh. The wagons are all in row four? I didn't do it. I mean I did. Uh.",
  },
  possumMom: { lostJoey: "One of my joeys is gone! Pip! PIP!" },
  weighmaster: {
    intro:
      "I am the Weighmaster. I weigh things. Your pumpkin is a thing. Proceed.",
    read: "Grower {Surname}. Entry: '{name}.' The chart says one thousand and... something. We shall see.",
    mass: "Mass is mass.",
    adequate: "Adequate.",
    air: "Air. Mostly air.",
    heavy: "Dense. Like my patience.",
    record: "...Noted.",
    exhibition: "EXHIBITION ONLY. Exhibit it somewhere else.",
    mini: "One mini. Adequate.",
    hmph: "Hmph.",
    stop: "Stop that.",
  },
  raccoons: {
    entry: "We would like to enter... one pumpkin. One. Large. Pumpkin.",
    offer: "Pumpkins. From... a farm. Don't ask which.",
  },
};
