// The Stand sheet: the queue, the day's takings and the reviews.
import { registerSheet } from "../registry.js";
import { el, icon } from "../dom.js";
import { clockLabel, dowName } from "../../sim/calendar.js";
import { SPECIES } from "../../sim/story.js";
import { own } from "../../sim/util.js";
import { atStand } from "../../sim/season.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { S, afterInset, money, statBox, stars } from "./ctx.js";

let standSig: string | null = null;
registerSheet("stand", {
  eyebrow: (s: State) =>
    `${clockLabel(s.clock.minute)} · ${dowName(s.clock.day, true)}`,
  title: () => "The stand",
  build(body, s, arg, api: Api) {
    standSig = null;
    body.classList.add("season-sheet");
    this.update?.(body, s, arg, api);
    afterInset(() => api.R?.cam?.frame?.("stand"));
  },
  update(body, s: State, _arg, _api) {
    const se = s.season,
      d = se.day;
    const sig = `${se.queue.length}|${d.served}|${d.byYou}|${Math.round(d.rev)}|${se.reviews[0]?.m}|${atStand(s)}|${s.patch.honeyJars}|${se.tier}|${d.walkoffs}`;
    if (sig === standSig) return;
    standSig = sig;
    body.innerHTML = "";
    body.append(
      el(
        "div.season-stats",
        {},
        statBox(se.queue.length, "in line", se.queue.length >= 4 ? "bad" : ""),
        statBox(d.served, "served"),
        statBox(money(d.rev), "today"),
        statBox(d.walkoffs, "gave up", d.walkoffs ? "bad" : ""),
      ),
    );
    body.append(
      el(
        "div.section",
        {},
        el("div.st-line", {
          html: atStand(s)
            ? `${icon("coin", "s")}<span>You're at the till. <b>RING UP</b> serves the front family at once; serve again within 1.5 s for a <b>Rush</b>.</span>`
            : `${icon("back", "s")}<span>You're away. Gran rings up one family every few seconds${se.gran.direct ? " (not now: she's on Route 46)" : ""}.</span>`,
        }),
      ),
    );
    const extras: string[] = [];
    if (s.clock.year >= S.tiers.fromYear)
      extras.push(
        `Prices: <b>${(se.tier[0] ?? "").toUpperCase() + se.tier.slice(1)}</b>`,
      );
    extras.push(`Honey on the shelf: <b>${s.patch.honeyJars}</b>`);
    if (s.patch.shinies.some((x) => x.state === "display"))
      extras.push("A shiny on display: folks smile at the till");
    if (s.hires?.dez === s.clock.year)
      extras.push(se.dez.away ? "Dez is 'on break'" : "Dez is on register two");
    body.append(
      el("div.section", {}, el("div.muted", { html: extras.join(" · ") })),
    );
    if (se.reviews.length)
      body.append(
        el(
          "div.section",
          {},
          el("div.eyebrow", { text: "Reviews" }),
          ...se.reviews.slice(0, 5).map((r) =>
            el(
              "div.season-review",
              {},
              el("span.stars", { text: stars(r.stars) }),
              el("span.who", {
                text: own(SPECIES, r.species)?.one ?? r.species,
              }),
              el("span", { text: r.text }),
            ),
          ),
        ),
      );
  },
});
