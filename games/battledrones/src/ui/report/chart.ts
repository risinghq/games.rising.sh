import type { Faction } from "../../sim/types";
import { fmtTime, type Sample } from "../../core/chronicle";
import { isMulti, sidesOf } from "../../sim/sides";
import type { ReportContext } from "./types";
import { short, sideName, escapeHtml } from "./format";

const VB_W = 320;

const VB_H = 104;

const PLOT = { x0: 6, x1: 314, y0: 10, y1: 94 };

function valueAt(samples: Sample[], t: number, f: Faction): number {
  let best = samples[0]!;
  for (const s of samples)
    if (Math.abs(s.t - t) < Math.abs(best.t - t)) best = s;
  return best.army[f] ?? 0;
}

export function chartHtml(ctx: ReportContext): string | null {
  const samples = ctx.chronicle.samples;
  if (samples.length < 3) return null;
  const T = Math.max(1, samples[samples.length - 1]!.t);
  const sides = sidesOf(ctx.world);
  const maxV = Math.max(
    1,
    ...samples.map((s) => Math.max(...sides.map((f) => s.army[f] ?? 0))),
  );
  const x = (t: number) => PLOT.x0 + (t / T) * (PLOT.x1 - PLOT.x0);
  const y = (v: number) => PLOT.y1 - (v / maxV) * (PLOT.y1 - PLOT.y0);
  const pts = (f: Faction) =>
    samples
      .map((s) => `${x(s.t).toFixed(1)},${y(s.army[f] ?? 0).toFixed(1)}`)
      .join(" ");
  const area = (f: Faction) =>
    `M${x(0).toFixed(1)},${PLOT.y1} L${pts(f).replace(/ /g, " L")} L${x(T).toFixed(1)},${PLOT.y1} Z`;
  // the reader's side draws on top
  const order: Faction[] = isMulti(ctx.world)
    ? [
        ...sides.filter((f) => ctx.spectator || f !== ctx.pov),
        ...(ctx.spectator ? [] : [ctx.pov]),
      ]
    : !ctx.spectator && ctx.pov === "red"
      ? ["blue", "red"]
      : ["red", "blue"];
  const marks = ctx.moments
    .map((m, i) => {
      const mx = x(m.t);
      const top = Math.max(...sides.map((f) => valueAt(samples, m.t, f)));
      const my = Math.max(PLOT.y0 + 2, y(top) - 9);
      return `<g class="mk ${m.tone}" data-i="${i}">
        <line x1="${mx.toFixed(1)}" y1="${(my + 7).toFixed(1)}" x2="${mx.toFixed(1)}" y2="${PLOT.y1}" class="mk-stem"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="7.5" class="mk-dot"/>
        <text x="${mx.toFixed(1)}" y="${(my + 3.4).toFixed(1)}" class="mk-n">${i + 1}</text>
      </g>`;
    })
    .join("");
  const mid = fmtTime(T / 2);
  // (a replay's labels are its players' names, from a record that may have come from anywhere: escaped)
  const label = (f: Faction) =>
    ctx.spectator
      ? `${sideName(f, ctx)} · ${escapeHtml(ctx.strategies?.[f] ?? "")}`
      : sideName(f, ctx);
  // (four sides' areas would muddy each other: a free-for-all draws lines only)
  const areas = isMulti(ctx.world)
    ? ""
    : order
        .map(
          (f) =>
            `<path d="${area(f)}" fill="url(#aar-g${f === "blue" ? "b" : "r"})" class="area"/>`,
        )
        .join("");
  return `
    <div class="aar-legend">
      ${sides.map((f) => `<span class="lk ${f}"><i></i>${label(f)}</span>`).join("\n      ")}
      <span class="cap">Army strength</span>
    </div>
    <svg class="aar-svg" viewBox="0 0 ${VB_W} ${VB_H}" role="img"
      aria-label="Army strength over time for ${sides.length === 2 ? "both" : "every"} side${sides.length === 2 ? "s" : ""}, with ${ctx.moments.length} key moments marked">
      <defs>
        <linearGradient id="aar-gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c9dff" stop-opacity="0.32"/><stop offset="1" stop-color="#4c9dff" stop-opacity="0"/></linearGradient>
        <linearGradient id="aar-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a" stop-opacity="0.28"/><stop offset="1" stop-color="#ff7a6a" stop-opacity="0"/></linearGradient>
      </defs>
      <line x1="${PLOT.x0}" y1="${PLOT.y1}" x2="${PLOT.x1}" y2="${PLOT.y1}" class="base"/>
      <line x1="${x(T / 2).toFixed(1)}" y1="${PLOT.y0}" x2="${x(T / 2).toFixed(1)}" y2="${PLOT.y1}" class="grid"/>
      ${areas}
      ${order.map((f) => `<polyline points="${pts(f)}" class="ln ${f}" pathLength="1"/>`).join("")}
      <line class="xh" x1="0" y1="${PLOT.y0 - 4}" x2="0" y2="${PLOT.y1}" visibility="hidden"/>
      ${sides.map((f) => `<circle class="xd ${f}" r="3.5" visibility="hidden"/>`).join("")}
      ${marks}
    </svg>
    <div class="aar-axis"><span>0:00</span><span>${mid}</span><span>${fmtTime(T)}</span></div>
    <p class="aar-readout">Tap or drag across the chart</p>`;
}

export function mountChart(
  el: HTMLElement,
  ctx: ReportContext,
  select: (i: number | null) => void,
): void {
  const svg = el.querySelector<SVGSVGElement>(".aar-svg");
  const readout = el.querySelector<HTMLElement>(".aar-readout");
  if (!svg || !readout) return;
  const samples = ctx.chronicle.samples;
  const T = Math.max(1, samples[samples.length - 1]!.t);
  const sides = sidesOf(ctx.world);
  const maxV = Math.max(
    1,
    ...samples.map((s) => Math.max(...sides.map((f) => s.army[f] ?? 0))),
  );
  const xh = svg.querySelector<SVGLineElement>(".xh")!;
  const dots = new Map(
    sides.map((f) => [f, svg.querySelector<SVGCircleElement>(`.xd.${f}`)!]),
  );
  const toVb = (clientX: number) => {
    const r = svg.getBoundingClientRect();
    return ((clientX - r.left) / Math.max(1, r.width)) * VB_W;
  };
  const showSample = (vx: number) => {
    const t = ((vx - PLOT.x0) / (PLOT.x1 - PLOT.x0)) * T;
    let s = samples[0]!;
    for (const c of samples) if (Math.abs(c.t - t) < Math.abs(s.t - t)) s = c;
    const sx = PLOT.x0 + (s.t / T) * (PLOT.x1 - PLOT.x0);
    xh.setAttribute("x1", String(sx));
    xh.setAttribute("x2", String(sx));
    xh.setAttribute("visibility", "visible");
    for (const f of sides) {
      const dot = dots.get(f)!;
      dot.setAttribute("cx", String(sx));
      dot.setAttribute(
        "cy",
        String(PLOT.y1 - ((s.army[f] ?? 0) / maxV) * (PLOT.y1 - PLOT.y0)),
      );
      dot.setAttribute("visibility", "visible");
    }
    readout.innerHTML = `<b>${fmtTime(s.t)}</b>${sides
      .map(
        (f) =>
          `<span class="rk ${f}"><i></i><em>${short(s.army[f] ?? 0)}</em> ${sideName(f, ctx)}</span>`,
      )
      .join("")}`;
    select(null);
  };
  const handle = (e: PointerEvent) => {
    const vx = toVb(e.clientX);
    // a moment marker within reach wins over the crosshair (≈ 40 px target)
    let hit: number | null = null;
    let bestD = 18;
    ctx.moments.forEach((m, i) => {
      const d = Math.abs(PLOT.x0 + (m.t / T) * (PLOT.x1 - PLOT.x0) - vx);
      if (d < bestD) {
        bestD = d;
        hit = i;
      }
    });
    if (hit !== null && e.type === "pointerdown") {
      xh.setAttribute("visibility", "hidden");
      for (const dot of dots.values()) dot.setAttribute("visibility", "hidden");
      const m = ctx.moments[hit]!;
      readout.innerHTML = `<b>${fmtTime(m.t)}</b> `;
      readout.append(`${m.title}: ${m.text}`);
      select(hit);
      return;
    }
    showSample(vx);
  };
  let down = false;
  svg.addEventListener("pointerdown", (e) => {
    down = true;
    handle(e);
  });
  svg.addEventListener("pointermove", (e) => {
    if (down || e.pointerType === "mouse") handle(e);
  });
  const up = () => (down = false);
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("pointerleave", up);
}

// ------------------------------------------------------------- sections ---
