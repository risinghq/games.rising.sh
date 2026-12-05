// The Prettiest contest: the judges' cards flip one by one, then the top three ribbons land from third up to first.
import { el } from "../../dom.js";
import {
  L,
  UI,
  now,
  next,
  haptic,
  setPanel,
  head,
  portrait,
  ord,
  type BeatBuilder,
} from "../ctx.js";
import { sfx } from "../sound.js";
import { entryOf, judgesFor } from "../../../sim/weighoff.js";
import type { State } from "../../../sim/types.js";

const QUIPS_BY_KEY: Record<string, { high: string; mid: string; low: string }> =
  L.pretty.quips;
const quip = (j: string, v: number) => {
  const Q = QUIPS_BY_KEY[j] || L.pretty.quips.mayor;
  return j === "moss"
    ? v >= 9
      ? Q.high
      : Q.mid
    : v >= 8.5
      ? Q.high
      : v >= 7
        ? Q.mid
        : Q.low;
};

export const pretty: BeatBuilder = (s, st) => {
  if (st.k !== "pretty") return null;
  const pr = s.weighoff.pretty,
    judges = pr?.judges || judgesFor(s.clock.year);
  let t0 = now();
  const mine = pr?.board.find((b) => b.id.startsWith("you")),
    ranked = (pr?.board || [])
      .filter((b) => b.place)
      .sort((a, b) => (a.place ?? 0) - (b.place ?? 0));
  const cards = judges.map((j, i) => {
    const v = mine?.cards?.[i];
    return el(
      "div.wo-judge",
      {},
      portrait(j, s),
      el("div.wo-card", {}, el("b", { text: v != null ? v.toFixed(1) : "—" })),
      el("span.q", { text: v != null ? quip(j, v) : "" }),
    );
  });
  const ribbons = el("div.wo-ribbons");
  setPanel(
    head(
      "Prettiest",
      mine
        ? mine.mustache
          ? "Not eligible"
          : `${entryOf(s, mine.id)?.name || "Yours"}: the judges' cards`
        : "The judges",
    ),
    mine?.mustache
      ? el("p.wo-note", { text: L.pretty.mustache })
      : el("div.wo-judges", {}, cards),
    ribbons,
  );
  let flipped = 0,
    ribboned = 0;
  return {
    fab: () =>
      ribboned >= Math.min(3, ranked.length) && now() - t0 > 900
        ? { label: "Next", icon: "next", onTap: next }
        : null,
    frame(s: State) {
      // the cards wait for the Mayor's "Judges, your cards, please" to be read, so the flips land after it
      if (!flipped && !ribboned && s.story.dialog.length) {
        t0 = now();
        return;
      }
      const t = (now() - t0) / 1000;
      if (mine && !mine.mustache)
        while (flipped < cards.length && t > 0.9 + flipped * 0.7) {
          cards[flipped]?.classList.add("flip");
          UI.api?.sound("pop");
          haptic(8);
          flipped++;
        }
      const after = mine && !mine.mustache ? 1.2 + cards.length * 0.7 : 0.9;
      const order = ranked.slice(0, 3).reverse();
      while (ribboned < order.length && t > after + ribboned * 0.9) {
        const b = order[ribboned];
        if (!b) break;
        const e = entryOf(s, b.id),
          place = b.place ?? 0;
        if (e)
          ribbons.prepend(
            el(
              "div.wo-ribbon",
              { class: `p${place} ${b.id.startsWith("you") ? "you" : ""}` },
              el("b", { text: ord(place) }),
              el("span", { text: e.you ? `${e.name} (yours)` : `${e.grower}` }),
              el("i", { text: b.total.toFixed(1) }),
            ),
          );
        UI.api?.sound(place === 1 ? "ching" : "plink");
        haptic(place === 1 ? 25 : 10);
        if (place === 1 && b.id.startsWith("you")) sfx("fanfare");
        ribboned++;
      }
    },
  };
};
