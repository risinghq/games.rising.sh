// What each thing says and when (plan §3.4): the poke table.
import { isWeekend } from "../calendar.js";
import { isActive } from "../events.js";
import type { State, Ctx, FreshEntry } from "../types.js";
import { TP } from "./ctx.js";
import { dig, fetch } from "./notes.js";
import type { LockId } from "./poke.js";

// ------------------------------------------------------------ what each thing says
// A target is a list of entries { when?(s, x), lines, lock?, act?(s, ctx, x) }: the first whose when() holds answers. x is
// { n (pokes of it today), burst, row, f, pct }. lock names the Road stop that opens it (its date and countdown are added).
// act may take over the answer (Biscuit's fetch, a dig) and returns { text?, note? } or null to keep the line.
export interface PokeX {
  n: number;
  burst: number;
  row: number;
  f: number;
  pct: number;
}
export type PokeWhen = (s: State, x: PokeX) => boolean;
export interface PokeFind {
  text: string;
  note: number;
}
export interface PokeEntry {
  when?: PokeWhen;
  lines: readonly FreshEntry[];
  lock?: LockId;
  burst?: boolean;
  act?: (s: State, ctx: Ctx) => PokeFind | null;
}
const met = (flag: string) => (s: State) => !!s.unlocks[flag];
const not =
  (fn: PokeWhen): PokeWhen =>
  (s, x) =>
    !fn(s, x);
const and =
  (...fns: PokeWhen[]): PokeWhen =>
  (s, x) =>
    fns.every((f) => f(s, x));
const foggy = (s: State) => s.weather.f >= 0.6;
const peaSoup = (s: State) => s.weather.f >= 0.82;
const growing = (s: State) =>
  s.clock.phase === "grow" || s.clock.phase === "october";
const offSeason = (s: State) => ["halloween", "winter"].includes(s.clock.phase);
export const STAGE: Record<string, string> = {
  tilled: "tilled and waiting",
  seeded: "seeded. Shh",
  sprouts: "sprouts, and very proud of them",
  vines: "vines everywhere",
  flowers: "in flower",
  green: "green fruit, getting bigger",
  ripe: "ripe",
  done: "picked clean",
};

export const TARGETS: Record<string, PokeEntry[]> = {
  hives: [
    // (insects are animals, not people: the bees hum, they don't sign notes)
    {
      when: offSeason,
      lines: [
        "Wrapped up for winter. A low hum inside: the bees are huddled up warm.",
      ],
    },
    {
      when: (s) => !!s.weather.heat,
      lines: [
        "Bzzz. Even the bees are fanning themselves.",
        "A hot buzz. The bees are doing the wing thing to keep cool.",
      ],
    },
    {
      when: and(foggy, not(met("marlene"))),
      lines: [
        "Nobody's home. Too damp out for bees.",
        "The hives are quiet. The bees are having a lie-in.",
        "A sleepy buzz from inside. Not today, thank you.",
        "Quiet hives. The bees don't fly in this murk.",
      ],
    },
    {
      when: foggy,
      lines: [
        "Nobody's home. Marlene's in, so the bees are too.",
        "Quiet hives. Marlene's at {pct}%. The bees won't fly in that.",
        "A sleepy buzz from inside. The bees are waiting Marlene out.",
        "The bees are in. Marlene's sulking, and so are they.",
      ],
    },
    {
      when: not(met("marlene")),
      lines: [
        "Bzzz. The bees are out and very busy.",
        "Bzzz. A bee looked at you. You looked at the bee.",
        "Bzzz. Clear morning, busy bees. They keep a tight schedule.",
        "A bee lands on your sleeve, checks you're not a flower, leaves.",
      ],
    },
    {
      lines: [
        "Bzzz. The bees are out: Marlene's at {pct}%.",
        "Bzzz. Marlene's thin today, so the bees are working.",
        "Bzzz. Clear morning, busy bees. They keep a tight schedule.",
        "A bee lands on your sleeve, checks you're not a flower, leaves.",
      ],
    },
  ],
  lighthouse: [
    {
      when: (_s, x) => x.burst >= TP.burst.n,
      burst: true,
      lines: [
        "BWAAAMP, BWAAAMP, BWAAAMP. Somewhere, a skunk is very startled.",
        "Three blasts. The whole Cove looks up. A gull files a complaint.",
      ],
    },
    {
      when: and(peaSoup, met("marlene")),
      lines: [
        "BWAAAMP. Out in the pea soup, something barks back.",
        "BWAAAMP. Marlene swallows it whole and asks for seconds.",
      ],
    },
    {
      lines: [
        "BWAAAMP.",
        "BWAAAMP. A gull takes it personally.",
        "BWAAAMP. The lighthouse says hello. Loudly.",
        "BWAAAMP. Biscuit howls along. Badly.",
      ],
    },
  ],
  scarecrow: [
    {
      when: (s: State) => isActive(s, "swarm"),
      lines: ["He's wearing the swarm like a hat. He's thrilled."],
    },
    {
      lines: [
        "He guards the patch. From what, nobody knows.",
        "His hat spins. He'd like you to know he did that himself.",
        "He's stood there since '79. He is not tired. He is never tired.",
        "A crow sits on his arm. They're friends. It's complicated.",
      ],
    },
  ],
  boat: [
    {
      when: and(peaSoup, met("marlene")),
      lines: ["Toot? The boat can't see a thing either."],
    },
    {
      lines: [
        "Toot toot.",
        "TOOT. Someone on the dock waves. It might be a gull.",
        "Toot toot. The boat bobs politely.",
        "Toot. A gull toots back. Show-off.",
        {
          t: "The boat toots back. Hal's cousin is out early.",
          when: met("marlene"),
        },
      ],
    },
  ],
  biscuit: [
    {
      when: (s, x) => x.n === TP.fetchOn && growing(s),
      act: fetch,
      lines: [
        "Biscuit fetched a stick. The best stick. He would like you to know that.",
        "Biscuit fetched Gran's slipper. Gran would like a word.",
        "Biscuit fetched a pine cone and sneezed at it.",
        "Biscuit fetched the same stick as yesterday. Loyal.",
      ],
    },
    {
      when: (_s, x) => x.n === 2,
      lines: ["Biscuit rolls over twice. Show-off."],
    },
    {
      when: (_s, x) => x.n > TP.fetchOn,
      lines: [
        "Biscuit is having the best day of his life.",
        "Biscuit would like this to go on forever.",
        "Biscuit flops over, done in. Happy.",
      ],
    },
    {
      lines: [
        "Biscuit rolls over. Belly up, tail going.",
        "Biscuit sneezes, delighted with himself.",
        "Biscuit brings you nothing and is very proud of it.",
      ],
    },
  ],
  farmer: [
    {
      lines: [
        "You. Mud on the knees. Very farmer.",
        "You check your pockets: seed, string, half a biscuit.",
        "You stretch. Something clicks. Farming!",
        "You wave at Biscuit. Biscuit waves back with his whole body.",
      ],
    },
  ],
  // an open row before Gran's plan opens the patch (the Row sheet takes over after that)
  rowLocked: [
    {
      when: (s) => !!s.weather.rain,
      lock: "plan",
      lines: ["Mud. Excellent mud. Gran's got plans for it."],
    },
    {
      lock: "plan",
      lines: [
        "Good dirt. Gran's got plans for it.",
        "Good dirt. Gran says it needs a rest. The dirt agrees.",
        "Good dirt. Biscuit dug a hole in it, then filled it in. Guilty.",
        "Good dirt. It smells like spring and worms.",
      ],
    },
  ],
  row: [
    { lines: [{ t: "Row {r}: {stage}.", when: met("patch") }, "Good dirt."] },
  ],
  bramble: [
    {
      when: (s: State) =>
        s.clock.phase === "grow" && s.clock.day >= (s.pokes.digNext ?? 0),
      act: dig,
      lines: [
        "Biscuit dug in the bramble. He found... dirt. He's proud of it anyway.",
        "Biscuit dug in the bramble and found a very old boot. Just the one.",
        "Biscuit dug in the bramble and came out wearing most of it.",
      ],
    },
    {
      lines: [
        "Bramble. Gran says Grandpa buried things in there.",
        "Bramble. It's winning. Gran says it always wins in the end.",
        "Bramble. Biscuit has opinions about the bramble.",
        "Bramble. Something in there is humming. Probably bees. Probably.",
      ],
    },
  ],
  barn: [
    {
      when: met("barn"),
      lines: ["Empty, echoey, and full of good intentions."],
    },
    {
      when: and(peaSoup, met("marlene")),
      lock: "barn",
      lines: ["The owls in the loft say hoo. Quietly. Marlene likes them."],
    },
    {
      lock: "barn",
      lines: [
        "Empty till September. Two owls rent the loft. Very quiet tenants.",
        "Empty and echoey. It smells of last year's hay.",
        "The door squeaks. The owls in the loft pretend not to hear.",
        "Empty till September. Biscuit checks it daily, in case.",
      ],
    },
  ],
  stand: [
    {
      when: offSeason,
      lines: ["Closed for the winter. Gran left a note: GONE CARVING."],
    },
    {
      when: (s: State) => s.clock.phase === "grow",
      lock: "open",
      lines: [
        "Gran's stand. She polishes the till every morning anyway.",
        "Gran's stand. The bell's polished. The sign says CLOSED, nicely.",
        "Gran's stand. The wagon's been washed twice. Nobody asked.",
        "Gran's stand. The price board says ???. Gran likes a mystery.",
      ],
    },
    {
      when: (s: State) =>
        s.clock.phase === "october" && !isWeekend(s.clock.day),
      lines: [
        "Closed till Saturday. Gran's counting pumpkins in her sleep.",
        'Closed till Saturday. Gran is rehearsing her "Hello, welcome!".',
      ],
    },
    { lines: ["Gran's stand. Open for business, and Gran means business."] },
  ],
  lot: [
    {
      lines: [
        "The car park. In October it's all cars. Right now it's all puddles.",
        "The car park. A gull is parked in space one. Badly.",
        "The car park. Somebody painted the lines wonky. Gran says it was Grandpa.",
        "The car park. Empty, apart from optimism.",
      ],
    },
  ],
  scale: [
    {
      lines: [
        "The Q.S.C. Official Scale. It's waiting for October. It's very patient.",
        "The scale says 0. Biscuit stood on it once and was devastated.",
      ],
    },
  ],
  giant: [{ lines: ["Grandpa's corner. It's very quiet out of season."] }],
  corn: [
    {
      lines: [
        "Corn. Very tall. In October it's a maze. Right now it's just rude.",
        "The corn whispers. It's mostly gossip.",
        "Something rustled in the corn. Probably a possum. Possibly two.",
        "Corn. Taller than you. Taller than Gran. Taller than the Mayor, who minds.",
      ],
    },
  ],
  dock: [
    {
      lines: [
        "The Mayor's dock. He waits here on big days. Today is a medium day.",
        "The dock groans. It's not a complaint. It's a dock.",
        "A gull is guarding the dock. Nobody hired him.",
        "The dock. The Mayor says it has a view. The view is mostly gulls.",
      ],
    },
  ],
  sea: [
    {
      when: (s: State) => isActive(s, "whale"),
      lines: ["Somebody big is out there. Showing off."],
    },
    {
      when: (s: State) => isActive(s, "kelp"),
      lines: ["There's kelp on the beach. The sea's been tidying."],
    },
    {
      when: and(peaSoup, met("marlene")),
      lines: ["The sea's in there somewhere. Marlene's sitting on it."],
    },
    {
      lines: [
        "Cold. Lovely. Cold.",
        "The sea says shhh. It says it all day.",
        "A wave comes in, looks around, goes back out.",
        "Somewhere out there, a seal is napping. Probably.",
      ],
    },
  ],
  cottage: [
    {
      when: not(met("marlene")),
      lines: [
        "The keeper's cottage. The kettle's always on. Nobody knows whose kettle.",
        "The keeper's cottage. A radio's playing up there. Very loudly.",
        "The keeper's cottage. Somebody up there howls at sunrise.",
        "The keeper's cottage. The mat says GO AWAY, very politely.",
      ],
    },
    {
      lines: [
        "Hal's cottage. He reads Marlene off his kitchen window every morning.",
        "Hal's cottage. The radio mast doubles as a washing line.",
        "Hal's cottage. You can hear him practising his Awooo.",
        "Hal's cottage. The mat says GO AWAY, very politely.",
      ],
    },
  ],
  sign: [
    {
      when: (s: State) => !!s.giant?.name,
      lines: [
        "{name}. The sign is very proud of it.",
        "{name}. Biscuit sits by the sign like he painted it.",
        "{name}, says the sign. The sign is optimistic.",
        "{name}. Biscuit tried to lick the paint. The paint won.",
      ],
    },
    {
      lines: [
        "Grandpa's corner, says the sign. It's saving room for her name.",
        "A sign with nothing much to say yet. It's waiting for a name.",
        "The sign. Grandpa painted the first one. Gran painted over it. Twice.",
        "A sign on a post. It has been practising looking proud.",
      ],
    },
  ],
};
