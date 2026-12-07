import { UG } from "../under/state.js";
import { G, giveSpark, q, qSet } from "../state.js";
import { choose, say } from "../dialog/dialogue.js";
import type { StoryCharacter } from "./types-and-helpers.js";
import { BR, N, act } from "./types-and-helpers.js";
import { oneOf } from "./conversation-primitives.js";
import { ENDLINES } from "../finale/epilogue.js";

export async function twinsTalk(c: StoryCharacter): Promise<void> {
  const p = q("pumpkins"),
    pip = N("pip")!,
    nell = N("nell")!;
  if (G.ending) return void (await oneOf(c, ENDLINES.twins()));
  if (p === 2) {
    await say(pip, `We didn't do anything.`);
    await say(nell, `We especially didn't do anything in Dad's old boots.`);
    await say(
      BR(),
      `You hid three prize pumpkins under the hay in Wil's barn so everyone would blame the troll.`,
    );
    await say(pip, `…It was a GOOD plan.`);
    await say(
      nell,
      `We were going to give them back! After the judging! So Wil would win next year instead, because everyone would feel sorry for him.`,
    );
    const i: number = await choose([
      {
        t: "Go and tell Wil yourselves.",
        sub: "and I won’t say a word about the boots",
      },
      {
        t: "Your secret’s safe. But they go back.",
        sub: "I’ll tell Wil where they are",
      },
      { t: "I’m telling Wil." },
    ]);
    if (i === 0) {
      await say(nell, `…Fine. FINE. Come on, Pip.`);
      await say(
        pip,
        `If we're doing this we're doing it properly. Here — a sparkler. From the festival box. It's a spark. That counts.`,
      );
      giveSpark("twins", "Pip and Nell");
      G.flags.twinsConfess = true;
      G.flags.twinsFate = "confess";
    } else if (i === 1) {
      await say(
        pip,
        `You're the best grown-up we've ever met. Here, a sparkler. It's a spark. That counts.`,
      );
      giveSpark("twins", "Pip and Nell");
      G.flags.twinsFate = "secret";
    } else {
      await say(nell, `Traitor.`);
      await say(pip, `TRAITOR.`);
      G.flags.twinsFate = "told";
    }
    qSet("pumpkins", 3);
    return;
  }
  await oneOf(
    c,
    act() === "A0"
      ? [`You can't catch us!`, `Tag! You're it!`]
      : [
          `Is the troll coming? Rook says the troll's coming.`,
          `We're not scared of the dark. Pip is.`,
          `Nell cheats. Don't tell her I said that.`,
        ],
  );
}

export function elowenHint(): string {
  const m = q("main");
  if (G.ending)
    return G.ending === "newfire" || G.ending === "smallfire"
      ? `Can you feel it? The Wood is warm at its edges. I am going home soon. Walk with me a little first.`
      : `…`;
  if (UG.zone === "crypt" && m === 8 && !G.flags.cryptWall)
    return `That wall is too clean for a barrow. Barrows lie. Look at it properly — Reveal.`;
  return (
    [
      `Elder Thom will be in the square, by the fountain. He lights the lanterns.`,
      `Orrin's tower is the round one at the north-west edge of the village. Pell will be inside.`,
      `Hold the lantern to the cauldron fire, and want it. Stand by the fire and press F.`,
      `The undercroft stairs go down from the tower's ground floor. Kindle the candles beside the cradle.`,
      `Thom should hear this from us, not from rumour. He was by the fountain.`,
      G.spells.flare
        ? `Hilda is waiting for us at the forge.`
        : `Hilda's forge is on the east side of the square. Draw from it, then speak to her.`,
      `Orrin's camp is out on the Barrow Downs, along the west road. Look for a cold campfire, and kindle it.`,
      G.flags.readAltar
        ? `East first, where the sun rises; then round the way the sun goes — south, west, and north last.`
        : G.spells.reveal
          ? `Stand by the altar in the middle of the stones and use Reveal (3).`
          : `We need old candle-light to read that altar. The chapel's altar candles, or the candles under the tower: draw from them.`,
      `The founders' barrow is the great mound west of the stones. Its door faces east.`,
      `Outside. Please. Under the sky.`,
      `Mother Hesk lives on an island in the Wisp Fen, south of the Downs. Follow the boardwalk out from the fen's edge.`,
      `Stand still near a wisp, lantern out, and let it come to you. Then draw its flame.`,
      `The Gloamwood path begins north of the mill. Light the lamps with Wisp (4), and burn the brambles with Flare (2).`,
      `The braziers, all four! Then strike while its shroud is down.`,
      `The Long Field is in the Southfields, south of the village, past the farms. If anyone owes us thanks, now is the time to ask for a spark.`,
      `Whatever you choose, I am glad it is you choosing.`,
      `Hold on. It is nearly midnight.`,
    ][Math.min(m, 16)] ?? `…`
  );
}
