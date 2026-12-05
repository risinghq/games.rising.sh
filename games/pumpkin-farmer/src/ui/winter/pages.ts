// Winter pages: the Ledger, the Crier, the Scrapbook.
import { el, fmt } from "../dom.js";
import { commas } from "../../sim/genetics.js";
import { ledgerSummary } from "../../sim/winter.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { Scrapbook, Owned } from "../../sim/state.js";
import { LW, ord, pctText } from "./ctx.js";

// ------------------------------------------------------------ winter pages
function sparkSvg(vals: number[], w = 300, h = 54, cls = "") {
  if (!vals.length) return "";
  const lo = Math.min(0, ...vals),
    hi = Math.max(1, ...vals),
    x = (i: number) =>
      vals.length === 1 ? w / 2 : (i / (vals.length - 1)) * (w - 12) + 6,
    y = (v: number) => h - 6 - ((v - lo) / (hi - lo)) * (h - 14);
  const pts = vals
    .map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  return (
    `<svg class="wi-spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="#dcd6c8" stroke-dasharray="3 3"/>` +
    `<polyline points="${pts}" fill="none" stroke="#d9782d" stroke-width="2.5" stroke-linejoin="round"/>${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${v >= 0 ? "#5d8a69" : "#b5543f"}"/>`).join("")}</svg>`
  );
}
function chartSvg(
  cur: { t: number; est: number }[],
  last: { t: number; est: number }[],
) {
  const all = [...cur, ...last],
    W = 320,
    H = 120;
  if (!all.length) return "";
  const tMax = Math.max(60, ...all.map((m) => m.t)),
    eMax = Math.max(100, ...all.map((m) => m.est));
  const P = (m: { t: number; est: number }) =>
    `${(8 + (m.t / tMax) * (W - 16)).toFixed(1)},${(H - 10 - (m.est / eMax) * (H - 22)).toFixed(1)}`;
  return (
    `<svg class="wi-chart" viewBox="0 0 ${W} ${H}" aria-label="Her growth chart">${last.length ? `<polyline points="${last.map(P).join(" ")}" fill="none" stroke="#a9b3ad" stroke-width="2" stroke-dasharray="5 4"/>` : ""}` +
    `<polyline points="${cur.map(P).join(" ")}" fill="none" stroke="#d9782d" stroke-width="3" stroke-linejoin="round"/></svg>`
  );
}
const row = (label: string, v: number, neg?: boolean | undefined) =>
  el(
    "div.ledger-row",
    {},
    el("span", { text: label }),
    el("span.v", {
      class: neg ? "neg" : null,
      text: (neg ? "−" : "") + fmt.money(v),
    }),
  );
export function ledgerPage(s: State) {
  const L = ledgerSummary(s),
    g = L.giant;
  const sec = (
    title: string,
    ...kids: (HTMLElement | null | (HTMLElement | null)[])[]
  ) => el("div.wi-sec", {}, el("div.eyebrow", { text: title }), ...kids);
  const out = [
    el(
      "div.wi-title",
      {},
      el("div.eyebrow", { text: `Year ${L.year} · ${s.meta.farmName}` }),
      el("h1", { text: "The ledger" }),
    ),
    el(
      "div.wi-net",
      { class: L.net < 0 ? "neg" : null },
      el("span", { text: "Net for the year" }),
      el("b", { text: fmt.money(L.net) }),
      el("div", { html: sparkSvg(L.nets.map((x) => x.net)) }),
      L.nets.length > 1
        ? el("small", {
            text: L.nets
              .map((x) => `Y${x.year} ${fmt.money(x.net)}`)
              .join(" · "),
          })
        : null,
    ),
  ];
  out.push(
    sec(
      "Income",
      ...(L.income.length
        ? L.income.map((x) => row(x.label, x.v))
        : [el("p.wi-note", { text: "Nothing came in this year." })]),
      el(
        "div.ledger-total",
        {},
        el("span", { text: "Total" }),
        el("span.num", { text: fmt.money(L.totalIn) }),
      ),
    ),
  );
  out.push(
    sec(
      "Spending",
      ...(L.expense.length
        ? L.expense.map((x) => row(x.label, x.v, true))
        : [el("p.wi-note", { text: "Nothing spent." })]),
      el(
        "div.ledger-total",
        {},
        el("span", { text: "Total" }),
        el("span.num", { text: `−${fmt.money(L.totalOut)}` }),
      ),
    ),
  );
  const fam = L.families;
  out.push(
    sec(
      "The season",
      el(
        "div.wi-facts",
        {},
        fam
          ? [
              fact("Families served", fmt.int(fam.served)),
              fact("Turned away on Route 46", fmt.int(fam.turned)),
              fact("Walked off", fmt.int(fam.walkOffs)),
            ]
          : null,
        fact(
          "Stars",
          `★ ${L.stars[0]?.toFixed(1)} → ${L.stars[1]?.toFixed(1)}`,
        ),
        L.buzzPeak != null
          ? fact("Buzz peak", `${Math.round(L.buzzPeak * 100)}%`)
          : null,
        fact("Went soft", fmt.int(L.waste.soft)),
        fact("Rotted", fmt.int(L.waste.rotten)),
        fact("Never ripened", fmt.int(L.waste.green)),
        L.waste.goat ? fact("Goat-eaten", fmt.int(L.waste.goat)) : null,
      ),
    ),
  );
  if (L.cards.length)
    out.push(
      sec(
        "Row report cards",
        ...L.cards.map((c) => el("div.wi-card", { text: c.text })),
      ),
    );
  if (g) {
    const kept = Object.entries(g.rituals || {})
      .filter(([, v]) => v)
      .map(
        ([k]) =>
          own(
            {
              talk: "talked to her",
              hat: "wore the hat",
              moon: "full moon",
              radio: "played the radio",
              secret: "kept the secret",
            },
            k,
          ) ?? k,
      );
    out.push(
      sec(
        "Your giant",
        el(
          "div.wi-giant",
          {},
          el("b", { text: g.name || "Your giant" }),
          el("span", {
            text:
              g.split === "blowout"
                ? LW.split
                : g.W
                  ? `${commas(g.W)} lb · ${pctText(g.pct ?? null)}${g.place ? ` · ${ord(g.place)} Heaviest` : ""}${g.exhibition ? " · exhibition only" : ""}`
                  : "",
          }),
          el("span", {
            text: `${g.creaks} creak${g.creaks === 1 ? "" : "s"}${g.pretty ? ` · ${ord(g.pretty)} Prettiest` : ""}`,
          }),
        ),
        el("div", { html: chartSvg(g.chart, g.last) }),
        g.last.length
          ? el("p.wi-legend", { text: `Dashed: ${g.lastName || "last year"}` })
          : null,
        kept.length
          ? el(
              "div.wi-chips",
              {},
              kept.map((k) => el("span.chip", { text: k })),
            )
          : el("p.wi-note", { text: "No rituals kept. She grew anyway." }),
      ),
    );
  }
  if (L.loan)
    out.push(
      sec(
        "Gran's cookie tin",
        el("p.wi-note", {
          text: `${fmt.money(L.loan)} still owed, repaid from 20% of next season's sales.`,
        }),
      ),
    );
  return out;
}
const fact = (k: string, v: string) =>
  el("div.wi-fact", {}, el("b", { text: v }), el("span", { text: k }));

export function crierPage(s: State, api: Api) {
  const ed = s.winter.edition;
  if (!ed) return [el("p", { text: "The presses are warming up." })];
  const photo = api.photo.load(ed.year);
  const box = (title: string, ...kids: (HTMLElement | null)[]) =>
    el("section.cr-box", {}, el("h3", { text: title }), ...kids);
  return [
    el(
      "article.crier",
      {},
      el(
        "header.cr-mast",
        {},
        el(
          "div.cr-top",
          {},
          el("span", { text: fill(LW.edition, { year: ed.year }) }),
          el("span", { text: LW.price }),
        ),
        el("h1", { text: LW.masthead }),
        el("div.cr-motto", { text: LW.motto }),
      ),
      el("h2.cr-head", { text: ed.headline }),
      ed.sub ? el("div.cr-sub", { text: ed.sub }) : null,
      el(
        "figure.cr-photo",
        {},
        photo
          ? el("img", { src: photo, alt: "The reveal" })
          : el("div.cr-nophoto", { text: LW.noPhoto }),
        el("figcaption", { text: `On the Q.S.C. Official Scale, Mon Oct 26.` }),
      ),
      ed.briefs.length
        ? el(
            "div.cr-briefs",
            {},
            ed.briefs.map((b) => el("p", { text: b })),
          )
        : null,
      box(
        LW.marleneHead,
        el("p", { text: ed.marlene.text }),
        el(
          "div.cr-fog",
          {},
          ed.marlene.spark.map((f, i) =>
            el("i", {
              style: { height: `${Math.round(8 + f * 40)}px` },
              title: ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"][i] ?? "",
            }),
          ),
        ),
      ),
      box(
        "Next year",
        ...[ed.fad, ed.judges, ed.mood]
          .flatMap((t) => (t ? [t] : []))
          .map((t) => el("p", { text: t })),
      ),
      box(
        "Letters to the editor",
        ...ed.letters.map((t) => el("p.cr-letter", { text: t })),
      ),
      box(
        LW.oldTimer.head,
        el("div.cr-by", { text: LW.oldTimer.by }),
        ...ed.column.map((t) => el("p", { text: t })),
      ),
      el(
        "section.cr-ad",
        {},
        el("h3", { text: LW.classifieds.head }),
        el("p", { text: ed.classified }),
      ),
    ),
  ];
}
const fill = (str: string, v: Record<string, unknown>) =>
  String(str).replace(/\{(\w+)\}/g, (m, k) => {
    const r = v[k];
    return r == null ? m : String(r);
  });

export const ownedKey = (o: Owned, k: string): k is keyof Owned & string =>
  Object.hasOwn(o, k);
export function scrapPage(
  _s: State,
  api: Api,
  p: Scrapbook | undefined,
  big = true,
) {
  if (!p)
    return el("p.wi-note", {
      text: "Your first page is printed after the weigh-off.",
    });
  const photo = api.photo.load(p.year);
  return el(
    "div.sb-page",
    { class: big ? "big" : null },
    el(
      "div.sb-photo",
      {},
      photo
        ? el("img", { src: photo, alt: `Year ${p.year}` })
        : el("div.cr-nophoto", { text: LW.noPhoto }),
      el("i.tape"),
    ),
    el(
      "div.sb-text",
      {},
      el("div.eyebrow", { text: `Year ${p.year}` }),
      el("h3", { text: p.split ? LW.split : p.name || "Your giant" }),
      el("p.sb-head", { text: p.headline }),
      el(
        "div.wi-facts",
        {},
        p.weight
          ? fact("Weight", `${commas(p.weight)} lb`)
          : fact("Weight", p.est ? `est. ${commas(p.est)} lb` : "—"),
        p.pct != null
          ? fact("vs chart", pctText(p.pct).replace(" vs chart", ""))
          : null,
        fact(
          "Heaviest",
          p.place ? ord(p.place) : p.exhibition ? "exhibition" : "—",
        ),
        fact(
          "Prettiest",
          p.pretty ? ord(p.pretty) : p.mustache ? "mustache" : "—",
        ),
        fact("Stars", `★ ${p.stars}`),
        fact("Net", fmt.money(p.net)),
      ),
      p.moment ? el("p.sb-moment", { text: `Best moment: ${p.moment}` }) : null,
    ),
  );
}
export function scrapbookPage(s: State, api: Api) {
  const pages = s.scrapbook || [],
    cur = pages.at(-1);
  return [
    el(
      "div.wi-title",
      {},
      el("div.eyebrow", { text: s.meta.farmName }),
      el("h1", { text: "The scrapbook" }),
    ),
    scrapPage(s, api, cur),
    pages.length > 1
      ? el(
          "div.wi-sec",
          {},
          el("div.eyebrow", { text: "Earlier pages" }),
          ...pages
            .slice(0, -1)
            .reverse()
            .map((p) => scrapPage(s, api, p, false)),
        )
      : null,
  ];
}
