const TALK_LEADERS: Record<string, StoryConversationFactory> = {
  // -- the Elder --
  thom: (c: StoryCharacter) => {
    const m = q('main');
    if (m === 0) return () => sceneAlarm();
    if (m === 4) return () => sceneReport();
    if (G.ending) return async () => oneOf(c, ENDLINES.thom());
    if (m === 14) return () => askField();
    if (m >= 15) return null;
    return async () => {
      if (m >= 9 && !G.flags.thomPrice) {
        await say(c, m >= 12 ? `The Long Field at midnight. I'll be there, stone or no stone.` : `Any word of Orrin? Of the stone?`);
        const i: number = await choose(['Ada told us what the Kindling costs.', 'Not yet.']);
        if (i === 0) {
          G.flags.thomPrice = true;
          await say(c, `Did she.`);
          await say(c, `...Then you know why it has to be me. I'm seventy-one. I've buried a wife and a brother. Better me than someone with a life still in front of them.`);
          await say(BR(), `That's not how it works. You don't get to be cold so they can be warm.`);
          await say(c, `That is exactly how it works, Master Dwarf. That's what an Elder is for.`);
          c.act = 'warm';
        } else await say(c, `Then hurry. Please.`);
        return;
      }
      await oneOf(c, m < 4 ? [
        `Go with Pell. If Orrin left you something, he meant you to have it.`,
        `Eleven Harvests I've carried that stone. I don't know what to do with my hands without it.`,
        `Rook will tear the mountain apart looking for that troll. Let him. It keeps him warm.`,
      ] : m < 12 ? [
        `Find Orrin. Find the stone. And come back, the three of you. The gloam are worse every year.`,
        `My hands? Old man's hands. Always cold. Don't fuss.`,
        `Keep to the paths after dark. The wayfires will see you home.`,
      ] : [
        `The Long Field at midnight. I'll be there, stone or no stone.`,
        `If you find him, tell that old fool I'm not angry. Tell him I'm furious, but I'm not angry.`,
      ]);
    };
  },
  // -- the apprentice --
  pell: (c: StoryCharacter) => {
    const m = q('main');
    if (m === 1) return () => sceneLantern();
    if (G.ending) return async () => oneOf(c, ENDLINES.pell());
    return async () => {
      if (m === 2) return void await say(c, `Hold it to the fire under the cauldron and… want it. That's all Master ever told me. You have to want it.`);
      if (m === 3) return void await say(c, `The undercroft stairs are behind me. Mind Fizzwick, he bites. Verbally.`);
      if (m >= 4 && m < 7 && !G.flags.pellWest) {
        G.flags.pellWest = true;
        await say(c, `He took it himself? …He must have had a reason. He always has a reason. Usually it's a terrible reason, but it's a reason.`);
        await say(c, `He's been walking out the west road every evening this week. Toward the Downs. Said he was “reading old stones”. He came back frozen every night.`);
        return;
      }
      await oneOf(c, m < 14 ? [
        `Master Orrin has a hat for everything. Thinking, walking, telling the Elder he's wrong. He took three with him. Three is a bad sign.`,
        `The top floor's his study. If he left a clue, it's up there, under a hat.`,
        `I've kept the cauldron going. It's the only thing in this tower I know how to do.`,
      ] : [
        `You found him! Is he— is he wearing a hat? He's not wearing a hat. Oh no.`,
        `I'll be on the Long Field with everyone. I'm bringing the cauldron. Don't ask.`,
      ]);
    };
  },
  // -- the captain --
  rook: (c: StoryCharacter) => {
    const m = q('main'), w = q('watch');
    if (G.ending) return async () => oneOf(c, ENDLINES.rook());
    if (m >= 6 && m < 15 && w <= 0) return () => sceneWatchStart();
    if (w === 3) return async () => {
      await say(c, `Four beacons. I can see the Heath from here, and the ridge, and the meadow. Like the old days.`);
      await say(c, `I don't hand these out. Hilda says it's a custom. I say it's a soft custom. Here.`);
      giveSpark('rook', 'Captain Rook'); qSet('watch', 4);
      await say(c, `If your fire ever goes out, come to mine. …Don't tell anyone I said that.`);
    };
    return async () => {
      if (G.flags.trollAwake && !G.flags.rookTroll && m >= 6) {
        G.flags.rookTroll = true;
        await say(c, `The troll guards the pass? Has guarded it for three hundred years? And nobody told the watch?`);
        await say(BR(), `To be fair, you'd have tried to arrest him.`);
        await say(c, `…I would have tried to arrest him.`);
        return;
      }
      await oneOf(c, m === 0 ? [`Evening. Keep your companions close after dark.`, `Quiet patrol. Lost goats, loud bards. The usual.`]
        : m < 5 ? [`If that troll's got the stone I'll have it back if I have to pull it out of his teeth.`, `Footprints the size of washtubs, all up the cave road. You tell me that's not a troll.`]
          : m === 5 ? [`Hilda. Forge. Now. You want fire with teeth before dark.`]
            : w === 2 ? [`Four beacons, four hills. The Heath by the fen, the Meadow over the river, the Gloamridge east of the wood and the Westridge on the downs.`]
              : [`They come down off the mountain in threes and fours. If they get past me, they get to the Long Field.`, `Keep your lantern full. They go for the light first.`]);
    };
  },
  // -- the smith --
  hilda: (c: StoryCharacter) => {
    const m = q('main');
    if (m === 5 && G.spells.flare) return () => sceneAxe();
    if (G.ending) return async () => oneOf(c, ENDLINES.hilda());
    return async () => {
      if (m === 5) return void await say(c, `Rook sent you. Course he did. Draw from the forge first — go on, it doesn't bite. Much.`);
      await oneOf(c, m < 5 ? [`Mind the sparks. They don't mind you.`, `Nine years that forge has burned. I'm not letting it go out for a festival, and I'm not letting it go out for a wizard.`]
        : [`How's the axe, dwarf?`, `If the fires go out at midnight, mine goes with them. Nine years. Gone in a breath. Find that stone.`, `Sparks are for friends. Don't waste them.`]);
      if (c._li === 0 && m > 5) await say(BR(), `Singing.`);
    };
  },
  // -- the innkeeper and her sleeping guest --
  marta: (c: StoryCharacter) => async () => {
    const b = q('basil');
    if (G.ending) return void await oneOf(c, ENDLINES.marta());
    if (b < 0 && q('main') >= 1) {
      await say(c, `Oh, love, you've a lantern — a working one? Then you can help me. Sir Basil's been asleep upstairs since noon and the grate in his room's gone cold.`);
      await say(c, `If the fires die at midnight I don't want him dying with them, the daft old knight. Light it for me? Room at the west end.`);
      qSet('basil', 0); return;
    }
    if (b === 1) {
      await say(c, `He's up? Talking about dragons? That's him, then. Bless you.`);
      await say(c, `Here. My hearth's been lit from the Hearthstone every year since I was a girl. Take a spark of it. Old custom.`);
      giveSpark('marta', 'Marta'); qSet('basil', 2); return;
    }
    await oneOf(c, q('main') === 0 ? [`Welcome to the Gilded Goose, loves! Hot cider's on the hob, and the stew's only slightly haunted.`, `Elder Thom will light the lanterns at dusk. You don't want to miss it.`]
      : [`Hot cider, on the house tonight. Nobody's paying for anything on a night like this.`, `Dunstan's in the cellar counting barrels. He counts when he's scared.`, `If you're going out after dark, take a scarf. Take two.`]);
  },
  basil: (c: StoryCharacter) => async () => {
    if (q('basil') === 1 || q('basil') === 2) { await oneOf(c, [`A dragon! I was dreaming of a dragon. It was very polite.`, `Harvest Eve already? Splendid. Is there cider? There's always cider.`, `I am a knight. Retired. Mostly from being awake.`]); return; }
    await say('nar', 'Sir Basil is asleep. He is snoring in a way that suggests he has done it professionally for years.');
  },
  // -- the baker --
  mira: (c: StoryCharacter) => async () => {
    const o = q('oven');
    if (G.ending) return void await oneOf(c, ENDLINES.mira());
    if (q('main') >= 1 && o < 0 && !fireLit('oven')) {
      await say(c, `My oven! I ran out when the bell rang and it went out. It's not been out in twenty years. Twenty! I could weep into the dough.`);
      if (G.flags.lantern) await say(c, `Is that a wick-lantern? Like Orrin's? Oh, please — kindle it for me. Just a breath of flame, it'll do the rest.`);
      else await say(c, `If only somebody could carry a flame in here without it blowing out…`);
      qSet('oven', 0); return;
    }
    if (o === 1) {
      await say(c, q('main') >= 14 ? `You lit it? Even with all this? Thank you, thank you. Take a spark — it's custom, and anyway you've earned a whole loaf.` : `Listen to it. Purring. Thank you, thank you. Take a spark — it's custom, and anyway you've earned a whole loaf.`);
      giveSpark('mira', 'Mira'); qSet('oven', 2); return;
    }
    await oneOf(c, [`Pumpkin loaf, fresh! Careful, it's hotter than gossip.`, `I've been baking since before dawn. The oven never sleeps, so neither do I.`, `If the fires go out at midnight, I'm going to hug this oven until it lights again.`]);
  },
  // -- the chapel --
  agnes: (c: StoryCharacter) => async () => {
    const s = q('shrine'), m = q('main');
    if (G.ending) return void await oneOf(c, ENDLINES.agnes());
    if (m >= 1 && s < 0) {
      await say(c, `Every Harvest Eve I carry a flame from this altar to the travellers' shrine at the crossroads, so anyone walking home tonight has a light.`);
      await say(c, `I can't leave the chapel tonight — too many frightened people with candles. Would you carry it for me? South road, past the Long Field.`);
      qSet('shrine', 0); return;
    }
    if (s === 1) {
      await say(c, `You lit it. Then somebody, somewhere tonight, will find their way home. That's a better prayer than any I know.`);
      giveSpark('agnes', 'Sister Agnes'); qSet('shrine', 2); return;
    }
    if (m >= 9 && !G.flags.agnesAda) {
      G.flags.agnesAda = true;
      await say(c, `You've been to the founders. I can see it on you — the dead leave a chill.`);
      await say(c, `We pray for Ada Emberwick every Harvest. “She brought the fire over the mountain.” I wonder now if we were praying for the right thing.`);
      return;
    }
    await oneOf(c, [`Light a candle for the harvest, traveller.`, `The candles on this altar were lit from the Hearthstone last Harvest. Old candle-flame sees clearly. That is what the Book says, anyway.`, `Fear is a cold thing. Stand by the candles a moment.`]);
  },
};
