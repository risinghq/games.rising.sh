// The Notebook tab: the growth chart, pedigree, the choices she has made and the creaks.
import { el, icon, fmt } from "../dom.js";
import { T } from "../../sim/tuning.js";
import { LINES } from "../../sim/story.js";
import { label as dateLabel, dayOf } from "../../sim/calendar.js";
import { hasFruit, estText } from "../../sim/giant.js";
import { COLOUR_NAMES, SHAPE_NAMES } from "../../sim/genetics.js";
import type { State } from "../../sim/types.js";
import { UI, plot } from "./state.js";
import { tabParts } from "./kit.js";
import type { Add } from "./kit.js";
import { chartSvg } from "./chart.js";

export function notebookTab(s: State) {
  const { list, add } = tabParts();
  chartSection(add);
  pedigreeSection(add);
  choicesSection(add);
  // creaks mean nothing before Old Moss explains them: year 1 hides the list until his lesson
  if (
    s.clock.year > 1 ||
    s.story.beats["giant.creak"] !== undefined ||
    plot(s).creaks.length
  )
    creaksSection(add);
  return list;
}

function chartSection(add: Add) {
  const chart = el("div.giant-chartbox"),
    legend = el("div.giant-legend"),
    facts = el("div.giant-facts");
  let sig: string | null = null;
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("ledger", "s")}Tape estimates` }),
      chart,
      legend,
      facts,
    ),
    (s: State) => {
      const p = plot(s),
        last = s.giant.history.at(-1),
        k = `${p.measures.length}|${p.setDay}|${s.clock.day}|${UI.plot}`;
      if (k === sig) return;
      sig = k;
      chart.innerHTML = hasFruit(p) ? chartSvg(s, p) : "";
      if (!p.measures.length)
        chart.append(
          el("div.empty-note", {
            html: `${icon("scale")}<span>${s.unlocks.measure ? "No tape yet." : `Edna's tape comes out at the Vine Crawl, ${dateLabel(dayOf(T.story.y1.crawl))}.`}</span>`,
          }),
        );
      legend.innerHTML = `<span class="dot"></span>${p.name || "This year"}${(last?.measures?.length ?? 0) > 1 ? ` <span class="dash"></span>Last year: ${last?.name || "her"}${last?.result?.W ? `, ${fmt.lb(last.result.W ?? 0)}` : ""}` : ""}`;
      facts.innerHTML = "";
      if (p.est) facts.append(el("span.chip", { text: estText(p.est) }));
      if (p.bestPerDay)
        facts.append(
          el("span.chip", { text: `Best day +${Math.round(p.bestPerDay)} lb` }),
        );
      if (p.measures.length)
        facts.append(
          el("span.chip", {
            text: `${p.measures.length} measure${p.measures.length > 1 ? "s" : ""}`,
          }),
        );
    },
  );
}

function pedigreeSection(add: Add) {
  const ped = el("div.giant-ped");
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("pumpkin", "s")}Pedigree` }),
      ped,
    ),
    (s: State) => {
      const p = plot(s),
        k = `${p.seed.id}|${p.father?.kind}|${p.vigorHint}|${p.color}|${p.shape}|${p.stage}`;
      if (ped.dataset.k === k) return;
      ped.dataset.k = k;
      ped.innerHTML = "";
      const item = (t: string, d: string) =>
        ped.append(
          el(
            "div.ledger-row",
            {},
            el("span", { text: t }),
            el("span.v", { text: d }),
          ),
        );
      item("Seed", p.seed.name);
      if (p.father)
        item(
          "Father",
          p.father.kind === "cross"
            ? `${p.father.name} pollen`
            : p.father.kind === "self"
              ? "herself (self)"
              : p.father.kind === "sib"
                ? "her sister (sib)"
                : "the Cove bees (open)",
        );
      if (p.vigorHint)
        item(
          "The vine",
          p.vigorHint === "vigorous"
            ? "looks vigorous"
            : p.vigorHint === "so-so"
              ? "looks so-so"
              : "looks steady",
        );
      if (hasFruit(p) && s.clock.day - p.setDay > 20)
        item(
          "Her looks",
          `${COLOUR_NAMES[p.color]}${p.stripe ? ", striped" : ""} · ${SHAPE_NAMES[p.shape]}`,
        );
      if ((p.F || 0) >= T.genetics.inbredBadge)
        ped.append(el("div.giant-badge", { text: LINES.genetics.inbred }));
    },
  );
}

/** [C] The choices you made this year, and what came of them (the receipts), newest first. */
function choicesSection(add: Add) {
  const choices = el("div.giant-choices");
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("check", "s")}Choices` }),
      choices,
    ),
    (s: State) => {
      const list = s.giant.notebook?.choices || [],
        k = `${list.length}|${list.at(-1)?.d}`;
      if (choices.dataset.k === k) return;
      choices.dataset.k = k;
      choices.innerHTML = "";
      if (!list.length) {
        choices.append(
          el("div.empty-note", {
            text: "Nothing decided yet. Moving day is the first.",
          }),
        );
        return;
      }
      for (const c of [...list].reverse())
        choices.append(
          el(
            "div.ledger-row",
            { class: c.id.startsWith("receipt:") ? "receipt" : null },
            el("span", { text: dateLabel(c.d) }),
            el("span.v", { text: c.text }),
          ),
        );
    },
  );
}

function creaksSection(add: Add) {
  const creaks = el("div.giant-creaks");
  add(
    el(
      "div.section",
      {},
      el("div.eyebrow", { html: `${icon("alert", "s")}Creaks` }),
      creaks,
    ),
    (s: State) => {
      const p = plot(s),
        k = JSON.stringify(p.creaks);
      if (creaks.dataset.k === k) return;
      creaks.dataset.k = k;
      creaks.innerHTML = "";
      if (!p.creaks.length) {
        creaks.append(el("div.empty-note", { text: "Not a peep. Yet." }));
        return;
      }
      for (const c of p.creaks)
        creaks.append(
          el(
            "div.ledger-row",
            {},
            el("span", {
              text: `${dateLabel(c.day)}${c.soft ? " · soft spot" : c.practice ? " · practice" : ""}`,
            }),
            el("span.v", {
              class: c.outcome === "split" ? "neg" : null,
              text: c.outcome
                ? `${c.outcome}${c.end ? ` ${dateLabel(c.end)}` : ""}`
                : "creaking now",
            }),
          ),
        );
    },
  );
}
