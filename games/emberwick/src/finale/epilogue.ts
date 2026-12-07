import { G, q } from "../state.js";
import { HATS } from "../story/quests/items.js";

export function sparkList(): string {
  const names: Record<string, string> = {
    hilda: "Hilda’s",
    mira: "Mira’s",
    marta: "Marta’s",
    agnes: "Agnes’s",
    wil: "Wil’s",
    twins: "the twins’ sparkler",
    rook: "Rook’s",
    hesk: "Mother Hesk’s",
    bess: "Old Bess’s",
    troll: "Grumblethorn’s belly-ember",
  };
  const l: string[] = G.sparks.map((s: string) => names[s] || s);
  return l.length > 1
    ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1]
    : l[0] || "the one you had";
}
export function epilogue(): string[] {
  const out: string[] = [];
  if (G.flags.trollAwake)
    out.push(
      `Grumblethorn came down for the pumpkin judging. Nobody had the nerve to tell him he couldn't enter. Rook shook his hand, which took both of Rook's.`,
    );
  else
    out.push(
      `Up on the mountain Grumblethorn slept on, sitting on the cold, and the pumpkins at the north fence went on disappearing.`,
    );
  if (G.flags.twinsFate === "confess")
    out.push(
      `Pip and Nell confessed about the Berthas, and spent the winter mucking out Wil's barn. Big Bertha won.`,
    );
  else if (G.flags.twinsFate === "secret")
    out.push(
      `Nobody ever found out who hid the Berthas. Pip and Nell grew up to be excellent at keeping secrets, which worried everyone.`,
    );
  else if (G.flags.twinsFate === "told")
    out.push(`Wil forgave the twins by spring. The twins did not forgive you.`);
  if (q("cat") >= 3)
    out.push(`Smudge never wandered off again, or at least never got caught.`);
  if (q("toad") >= 2) out.push(`Bartholomew is still sulking.`);
  if (G.hats.length)
    out.push(
      `Orrin got back ${G.hats.length === HATS.length ? "every one" : ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][G.hats.length] || G.hats.length} of his hats. ${G.hats.length >= 8 ? "He wore them all at once at the Harvest feast, and nobody trusted him for a week." : "He says the rest are on adventures of their own."}`,
    );
  if (G.flags.trust === 0)
    out.push(`You never quite forgave Elowen. She never quite asked you to.`);
  return out;
}
export const ENDLINES = {
  thom: () =>
    G.ending === "old"
      ? [
          `Twelve. I'll stop at twelve. Orrin says I'm stopping at twelve.`,
          `Go and eat something. That's an order from your Elder.`,
        ]
      : [
          `Warm hands. Do you know how long it's been?`,
          `We'll need a new custom, I suppose. Every Harvest Eve, everybody gives a spark. I like it better.`,
        ],
  pell: () => [
    `Master Orrin is wearing ${Math.max(1, G.hats.length)} hat${G.hats.length === 1 ? "" : "s"} today. It's a good sign. I think.`,
    `He says I can learn to carry a lantern now. Not a wick-lantern. An ordinary one. It's a start.`,
  ],
  rook: () => [
    `Quiet night, they'll call it. Quiet.`,
    G.flags.trollAwake
      ? `I'm going up the mountain later. With pumpkins. Don't laugh.`
      : `If you ever want a job on the watch, there's one going.`,
  ],
  hilda: () => [
    G.ending === "newfire" || G.ending === "smallfire"
      ? `My forge went out for the first time in nine years. And I lit it again from a fire my own hands helped make. Strange feeling.`
      : `Nine years and a night. Still burning.`,
    `Tell your dwarf his axe is welcome back any time.`,
  ],
  marta: () => [
    `Breakfast's on the house. Everything's on the house. I may never charge anyone again.`,
    `Sir Basil slept through the whole thing. Of course he did.`,
  ],
  mira: () => [
    `First loaf of the morning. Take it, take it, it's yours.`,
    `The oven's never been warmer. I think it was worried.`,
  ],
  agnes: () => [
    `I've stopped praying for the founders. I've started praying for the Wood.`,
    `Somebody walked home by the crossroads shrine last night. Somebody always does.`,
  ],
  bess: () => [
    q("cat") >= 3
      ? `Smudge says thank you. Well, he doesn't. But he would.`
      : `Still no cat. There's always a cat. Somewhere.`,
    `Mind the step.`,
  ],
  ned: () => [`Fish are biting. Even the fish feel better.`],
  wil: () => [`Big Bertha's the biggest she's ever been. Judging's at noon.`],
  twins: () => [
    `Did you see the fire? Did you SEE it?`,
    `We're not allowed near the barn any more.`,
  ],
  hesk: () => [`The wisps are brighter this morning. Don't touch the jars.`],
  troll: () => [
    `Troll is going to the pumpkin judging. Troll is going to win.`,
    `Duchess says good morning.`,
  ],
  orrin: () => [
    `I have decided to take up gardening. In the Wood. With permission.`,
    `Thank you. That's all. Thank you. I've never been very good at it, so I'm practising.`,
  ],
  minor: () => [
    `What a night. What a night.`,
    `I'm going to sleep for a week.`,
    `Did you hear? They say the Gloamwood's gone green at the edges.`,
  ],
} satisfies Record<string, () => string[]>;
