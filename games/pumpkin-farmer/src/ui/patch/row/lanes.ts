// The ripeness lanes (Details): every row's fruit through Sep and Oct, with this row's choice as a dashed lane.
import { label, dayOf } from "../../../sim/calendar.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import { OCT1, varietyColor } from "../shared.js";
import { ui } from "./state.js";

type BarData = ReturnType<typeof P.forecastBar>;
type BarRow =
  | BarData["rows"][number]
  | {
      row: number;
      v: string | null;
      proj: NonNullable<BarData["ghost"]>;
      hist: number[];
    };

const EMPTY_LANE_COLOR = "#e3d6c2";
const FALLBACK_COLOR = "#d8762c";

export function bar(wrap: HTMLElement, s: State) {
  const barOpts: object = {
    row: ui.row,
    variety: ui.day != null ? ui.variety : null,
    day: ui.day ?? s.clock.day,
  };
  const data = P.forecastBar(s, barOpts);
  const W = Math.max(280, wrap.clientWidth - 12 || 340),
    x0 = 26,
    x1 = W - 4,
    from = data.from,
    span = data.to - from + 1,
    dx = (x1 - x0) / span;
  const X = (d: number) =>
    x0 + (Math.max(from, Math.min(data.to + 1, d)) - from) * dx;
  const open = data.rows.filter((r) => !r.closed);
  const LH = 14,
    GAP = 3,
    HEAD = 19,
    top0 = HEAD + 3,
    ghostY = top0 + open.length * (LH + GAP) + 1,
    H = ghostY + (data.ghost ? LH + 3 : 0) + 14;
  const out: string[] = [];
  data.weekends.forEach((w, i) => {
    out.push(
      `<rect class="wkband" x="${X(w.sat)}" y="${HEAD}" width="${2 * dx}" height="${H - HEAD - 13}"/>`,
    );
    out.push(
      `<text class="wkl" x="${X(w.sat) + dx}" y="${HEAD - 2}">W${i + 1}</text>`,
    );
  });
  const wo = X(data.weighoff) + dx / 2;
  out.push(
    `<line class="wo" x1="${wo}" x2="${wo}" y1="${HEAD - 14}" y2="${H - 12}"/>`,
  );
  if (data.today >= from && data.today <= data.to) {
    const tx = X(data.today) + dx / 2;
    out.push(
      `<line class="today" x1="${tx}" x2="${tx}" y1="${HEAD - 4}" y2="${H - 12}"/><circle class="todayc" cx="${tx}" cy="${HEAD - 5}" r="3"/>`,
    );
  }
  open.forEach((r, i) => {
    const y = top0 + i * (LH + GAP),
      sel = r.row === ui.row;
    out.push(
      `<rect class="lane ${sel ? "sel" : ""}${r.planned ? " planned" : ""}" x="${x0}" y="${y}" width="${x1 - x0}" height="${LH}" rx="4"/>`,
    );
    out.push(
      `<g class="rowlab ${sel ? "sel" : ""} ${r.v ? "" : "empty"}"><circle cx="11" cy="${y + LH / 2}" r="8.5" fill="${r.v ? (varietyColor(r.v) ?? EMPTY_LANE_COLOR) : EMPTY_LANE_COLOR}"/><text x="11" y="${y + LH / 2 + 3.5}">${r.row + 1}</text></g>`,
    );
    out.push(rowShape(r, data, X, dx, y, LH, r.planned));
  });
  if (data.ghost) {
    const g = data.ghost,
      y = ghostY;
    out.push(
      `<rect class="lane ghostlane" x="${x0}" y="${y}" width="${x1 - x0}" height="${LH}" rx="4"/>`,
    );
    out.push(
      `<circle class="ghostdot" cx="11" cy="${y + LH / 2}" r="7" stroke="${varietyColor(g.v ?? "") ?? FALLBACK_COLOR}"/>`,
    );
    out.push(
      rowShape(
        { row: -1, proj: g, hist: [], v: g.v },
        data,
        X,
        dx,
        y,
        LH,
        true,
      ),
    );
  }
  const ticks: [number, string, string][] = [
    [from, "Sep 1", ""],
    [dayOf("Sep 15"), "15", ""],
    [OCT1, "Oct 1", ""],
    [dayOf("Oct 15"), "15", ""],
    [data.weighoff, "Weigh-off", "woax"],
  ];
  for (const [d, t, cls] of ticks) {
    out.push(
      `<line class="tick" x1="${X(d) + dx / 2}" x2="${X(d) + dx / 2}" y1="${H - 12}" y2="${H - 9}"/><text class="axl ${cls}" x="${X(d) + dx / 2}" y="${H - 1}">${t}</text>`,
    );
  }
  wrap.innerHTML =
    `<svg class="fbar" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Ripeness of every row, September to October">${out.join("")}</svg>` +
    legend(s, data);
}

/** A row's lane: green while growing, an orange swell while prime, brown while soft, give-or-take whiskers on the middle day. */
function rowShape(
  r: BarRow,
  data: BarData,
  X: (d: number) => number,
  dx: number,
  y: number,
  LH: number,
  ghost: boolean | undefined,
) {
  const pr = "proj" in r ? (r.proj ?? null) : null,
    hist = "hist" in r ? r.hist : [];
  const from = data.from,
    to = data.to,
    today = data.today;
  if (!pr && !hist?.length) return "";
  const days: { g: number; p: number; s: number }[] = [];
  for (let d = from; d <= to; d++) {
    const h = d < today ? hist?.[d - from] : null;
    days.push(
      Array.isArray(h)
        ? { g: h[0] ?? 0, p: h[1] ?? 0, s: h[2] ?? 0 }
        : P.stateOn(pr, d),
    );
  }
  const peak = Math.max(1, ...days.map((o) => o.p + o.s)),
    mid = y + LH / 2,
    base = y + LH - 1,
    hh = LH - 2;
  let gPath = "",
    pPath = `M${X(from)} ${base}`,
    sPath = `M${X(from)} ${base}`;
  days.forEach((o, i) => {
    const x = X(from + i),
      xn = x + dx,
      tot = o.g + o.p + o.s || 1;
    if (o.g > 0 && o.g / tot > 0.25) gPath += `M${x} ${mid}H${xn}`;
    const yp = base - hh * (o.p / peak),
      ys = base - hh * ((o.p + o.s) / peak);
    pPath += `L${x} ${yp}L${xn} ${yp}`;
    sPath += `L${x} ${ys}L${xn} ${ys}`;
  });
  pPath += `L${X(to + 1)} ${base}Z`;
  sPath += `L${X(to + 1)} ${base}Z`;
  const k = ghost ? " ghost" : "";
  let svg = `<path class="g${k}" d="${gPath}"/><path class="s${k}" d="${sPath}"/><path class="p${k}" d="${pPath}"/>`;
  if (pr?.mid != null && pr.whisker > 0.4 && pr.mid <= to + 1) {
    const a = X(pr.mid - pr.whisker) + dx / 2,
      b = X(pr.mid + pr.whisker) + dx / 2,
      m = X(pr.mid) + dx / 2;
    svg += `<path class="wh" d="M${a} ${mid}H${b}M${a} ${mid - 3.5}V${mid + 3.5}M${b} ${mid - 3.5}V${mid + 3.5}"/><circle class="whm" cx="${m}" cy="${mid}" r="2.4"/>`;
  }
  if (pr && pr.late && (pr.mid == null || pr.mid > to - 4))
    svg += `<text class="late" x="${X(to) - 2}" y="${mid + 3.5}">won't make it</text>`;
  else if (pr?.mid != null && pr.mid < from)
    svg += `<text class="early" x="${X(from) + 3}" y="${mid + 3.5}">◂ ripe ${label(pr.mid)}</text>`;
  return svg;
}

/** The lanes' legend: the row's own weekends (never the whole plan's: the old "covers" bug) and its ripe day, give or take. */
function legend(s: State, data: BarData) {
  const g = data.ghost,
    pr = data.rows.find((r) => r.row === ui.row && "proj" in r && r.proj)?.proj,
    row = s.patch.rows[ui.row];
  const give = (w: number) =>
    w > 0.4 ? `, give or take ${Math.max(1, Math.round(w))} days` : "";
  let note;
  if (g)
    note =
      g.mid == null || g.late
        ? 'Sown then, it <b class="bad">won\'t be ripe in time</b>'
        : `Ripe ~<b>${label(g.mid)}</b>${give(g.whisker)} · for <b>${P.spanText(P.ghostTargets(s, g.v ?? ui.variety, ui.day ?? undefined)) || "no weekend"}</b>`;
  else if (row?.stage === "done")
    note = `Row ${ui.row + 1} is done for the year.`;
  else if (pr?.mid != null)
    note = `Row ${ui.row + 1}: ripe ~<b>${label(pr.mid)}</b>${give(pr.whisker)} · for <b>${P.spanText(P.rowTargets(s, ui.row)) || "no weekend"}</b>`;
  else note = "Every row, September to October.";
  return `<div class="fbar-legend"><span class="k g"></span>growing<span class="k p"></span>prime<span class="k s"></span>soft<span class="note">${note}</span></div>`;
}
