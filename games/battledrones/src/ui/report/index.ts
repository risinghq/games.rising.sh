import "./report.css";
import { chronicleOf, moments as storyBeats } from "../../core/chronicle";
import type { ReportOpts, ReportContext, ReportSection } from "./types";
import { extraSections } from "./sections";
import { chartHtml, mountChart } from "./chart";
import { headHtml, momentsHtml } from "./head";
import { mvpRowHtml } from "./mvp";
import { statsHtml } from "./stats";
import { tipHtml } from "./tip";
import { escapeHtml } from "./format";

/**
 * The after-action report: the end screen of a skirmish. It tells the
 * match's story from the chronicle — an army-strength timeline with the key
 * moments marked on it, the MVP unit, the stats (correct kill counts), and
 * one tip for next time; in spectator mode, both commanders' stories.
 *
 * Extension point: addReportSection() lets later features (career medals…)
 * add a block without touching this file's layout code.
 *
 * A sound duel's report (`opponent` set) names the sides You and Friend,
 * heads its line "vs your friend · <map> · <time> · over sound", and its tip
 * says nothing of difficulty or the AI; its own section (the record, the
 * link, the sync check) comes from src/versus through addReportSection. A
 * duel that ended with no result has no winner (null) and a head override.
 */

export type { ReportContext, ReportOpts, ReportSection } from "./types";
export { addReportSection } from "./sections";
export { headline } from "./head";
export { mvpCard } from "./mvp";
export { extraStatRows, goliathsFielded, calldownCounts } from "./stats";

export function showReport(endEl: HTMLElement, o: ReportOpts): void {
  const chronicle = chronicleOf(o.world);
  chronicle.finish();
  const ctx: ReportContext = {
    ...o,
    chronicle,
    won: !o.spectator && o.winner === o.pov,
    mvp: chronicle.mvp(),
    moments: storyBeats(chronicle, o.spectator ? null : o.pov),
  };
  const builtIn: ReportSection[] = [
    { id: "chart", order: 10, col: "left", render: chartHtml },
    { id: "moments", order: 20, col: "left", render: momentsHtml },
    {
      id: "mvp",
      order: 30,
      render: (c: ReportContext) =>
        mvpRowHtml(c.world, c.mvp, c.pov, c.spectator),
    },
    { id: "stats", order: 40, render: statsHtml },
    { id: "tip", order: 50, render: tipHtml },
  ];
  const sections = [...builtIn, ...extraSections].sort(
    (a, b) => a.order - b.order,
  );

  const rendered: { s: ReportSection; html: string }[] = [];
  for (const s of sections) {
    let html: string | null = null;
    try {
      html = s.render(ctx);
    } catch (e) {
      console.warn("report section failed:", s.id, e);
    }
    if (html) rendered.push({ s, html });
  }
  let delay = 120;
  const block = (r: { s: ReportSection; html: string }) => {
    delay += 110;
    return `<section class="aar-sec sec-${r.s.id}" data-id="${r.s.id}" style="--d:${delay}ms">${r.html}</section>`;
  };
  const left = rendered
    .filter((r) => r.s.col === "left")
    .map(block)
    .join("");
  const right = rendered
    .filter((r) => r.s.col !== "left")
    .map(block)
    .join("");
  endEl.hidden = false;
  const button = (a: { id: string; label: string; cls?: string }) =>
    `<button id="${a.id}" class="cta ${a.cls ?? ""}">${escapeHtml(a.label)}</button>`;
  endEl.innerHTML = `
    <div class="panel aar ${ctx.spectator ? "spec" : ctx.winner === "draw" || ctx.winner === null ? "draw" : ctx.won ? "won" : "lost"}">
      <header class="aar-sec aar-head" style="--d:0ms">${headHtml(ctx)}</header>
      <div class="aar-cols"><div class="aar-col l">${left}</div><div class="aar-col r">${right}</div></div>
      <div class="aar-actions${o.actions?.length || o.after?.length ? " more" : ""}">
        ${(o.actions ?? []).map(button).join("")}
        <button id="again" class="cta${o.actions?.length ? " alt" : ""}">${escapeHtml(o.rematchLabel ?? "↻ Rematch")}</button>
        ${(o.after ?? []).map(button).join("")}
        <button id="menu" class="cta alt">Main menu</button>
      </div>
    </div>`;
  // moment texts may carry callsigns or names: set as text, not markup
  endEl.querySelectorAll<HTMLElement>(".aar-moments li").forEach((li) => {
    const m = ctx.moments[Number(li.dataset.i)];
    const mx = li.querySelector<HTMLElement>(".mx");
    if (m && mx) mx.textContent = m.text;
  });
  const select = (i: number | null) => {
    endEl
      .querySelectorAll<HTMLElement>(".aar-moments li")
      .forEach((li) => li.classList.toggle("on", Number(li.dataset.i) === i));
    endEl
      .querySelectorAll<SVGGElement>(".aar-svg .mk")
      .forEach((g) => g.classList.toggle("on", Number(g.dataset.i) === i));
  };
  const chartEl = endEl.querySelector<HTMLElement>(".sec-chart");
  if (chartEl) mountChart(chartEl, ctx, select);
  endEl.querySelectorAll<HTMLElement>(".aar-moments li").forEach((li) =>
    li.addEventListener("click", () => {
      const i = Number(li.dataset.i);
      select(li.classList.contains("on") ? null : i);
    }),
  );
  for (const r of rendered) {
    const el = endEl.querySelector<HTMLElement>(
      `.aar-sec[data-id="${r.s.id}"]`,
    );
    if (el && r.s.mount) r.s.mount(el, ctx);
  }
  for (const a of [...(o.actions ?? []), ...(o.after ?? [])])
    endEl.querySelector(`#${a.id}`)?.addEventListener("click", a.on);
  endEl.querySelector("#again")!.addEventListener("click", o.onRematch);
  endEl.querySelector("#menu")!.addEventListener("click", o.onMenu);
}
