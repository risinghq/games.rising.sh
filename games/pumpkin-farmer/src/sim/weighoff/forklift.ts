// The forklift: the Y2+ September prep card.
import { line } from "../story.js";
import { CATALOGUE } from "../economy.js";
import type { State, Ctx } from "../types.js";
import { L } from "./ctx.js";

// ------------------------------------------------------------ the forklift (Y2+ September prep card)
export function forkliftCard(s: State, ctx: Ctx) {
  const it = CATALOGUE.forklift,
    C = L.forklift;
  ctx.card({
    kind: "forklift",
    data: {
      title: C.title,
      eyebrow: C.eyebrow,
      speaker: "vance",
      text: C.text,
      choices: [
        {
          id: "rent",
          label: line(s, C.rent[0], { price: it.price }),
          sub: C.rent[1],
        },
        { id: "heave", label: C.heave[0], sub: C.heave[1], primary: true },
      ],
      defaultChoice: "heave",
    },
  });
}
