// The strip: Sep 1 - Oct 31, the four weekends, the other rows' windows faint, and this row's ripe window: drag it. The
// window's soft glow is its give-or-take (no "±" anywhere: rulings R11).
import { el } from "../../dom.js";
import { weekends, LAST_DAY, dayOf } from "../../../sim/calendar.js";
import { T } from "../../../sim/tuning.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { SEP1, OCT1, planted, varietyColor } from "../shared.js";
import { ui } from "./state.js";
import { liveCrates } from "./crates.js";

const STRIP = { h: 54, top: 14, from: SEP1, to: LAST_DAY };
const FALLBACK_COLOR = "#d8762c";

interface Geometry {
  dayAt: (px: number) => number;
}

function drawStrip(wrap: HTMLElement, s: State): Geometry {
  const W = Math.max(280, wrap.clientWidth || 358),
    x0 = 4,
    x1 = W - 4,
    span = STRIP.to - STRIP.from + 1,
    dx = (x1 - x0) / span;
  const X = (d: number) =>
      x0 + (Math.max(STRIP.from, Math.min(STRIP.to + 1, d)) - STRIP.from) * dx,
    H = STRIP.h,
    base = H - 12;
  const out: string[] = [],
    g = ui.day != null ? P.ghost(s, ui.variety, ui.day) : null;
  weekends().forEach((w, i) => {
    const on = ui.span && i >= ui.span[0] && i <= ui.span[1],
      pulse = P.lessonStep(s) === "row1" && ui.row === 0 && i === 0 && !on;
    out.push(
      `<rect class="sw ${on ? "on" : ""} ${pulse ? "pulse" : ""}" x="${X(w.sat) - 1}" y="${STRIP.top - 4}" width="${2 * dx + 2}" height="${base - STRIP.top + 6}" rx="3"/>`,
    );
    out.push(
      `<text class="swl ${on ? "on" : ""}" x="${X(w.sat) + dx}" y="${STRIP.top - 6}">W${i + 1}</text>`,
    );
  });
  // the other rows' windows: thin lines, so the weekends you've already covered show
  s.patch.rows.forEach((row, r) => {
    if (r === ui.row || !row.open || !(planted(row) || row.plan)) return;
    const pr = P.projectRow(s, r);
    if (pr?.mid == null) return;
    out.push(
      `<rect class="sother" x="${X(pr.ripeFrom)}" y="${base + 2}" width="${Math.max(2, X(pr.primeTo) - X(pr.ripeFrom))}" height="3" rx="1.5" fill="${varietyColor(P.displayVariety(row) || row.plan?.variety) ?? FALLBACK_COLOR}"/>`,
    );
  });
  out.push(
    `<line class="saxis" x1="${x0}" x2="${x1}" y1="${base}" y2="${base}"/>`,
  );
  const marks: [number, string][] = [
    [SEP1, "Sep"],
    [OCT1, "Oct"],
    [dayOf(T.calendar.weighoff), "Weigh-off"],
  ];
  for (const [d, t] of marks)
    out.push(
      `<text class="sax" x="${X(d) + (t === "Sep" ? 0 : dx / 2)}" y="${H - 1}" text-anchor="${t === "Sep" ? "start" : "middle"}">${t}</text>`,
    );
  if (g && g.mid != null) {
    let path = `M${X(STRIP.from)} ${base}`;
    const peak = Math.max(
      1,
      ...Array.from({ length: span }, (_, k) => P.stateOn(g, STRIP.from + k).p),
    );
    for (let k = 0; k < span; k++) {
      const y =
        base - (base - STRIP.top - 4) * (P.stateOn(g, STRIP.from + k).p / peak);
      path += `L${X(STRIP.from + k)} ${y}L${X(STRIP.from + k + 1)} ${y}`;
    }
    path += `L${X(STRIP.to + 1)} ${base}Z`;
    const blur = Math.max(1, g.whisker * dx * 0.5).toFixed(1),
      fill = varietyColor(ui.variety) ?? FALLBACK_COLOR;
    out.push(
      `<path class="sglow" d="${path}" fill="${fill}" style="filter: blur(${blur}px)"/>`,
      `<path class="sripe" d="${path}" fill="${fill}"/>`,
    );
    const m = X(g.mid) + dx / 2;
    out.push(
      `<g class="shandle"><circle cx="${m}" cy="${base}" r="9"/><path d="M${m - 4} ${base}l-3 0M${m + 4} ${base}l3 0" /></g>`,
    );
  } else
    out.push(
      `<text class="shint" x="${x0 + 6}" y="${STRIP.top + 10}">Drag here to place</text><text class="shint" x="${x0 + 6}" y="${STRIP.top + 25}">the ripe window</text>`,
    );
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="When row ${ui.row + 1} would be ripe, September to October">${out.join("")}</svg>`;
  return { dayAt: (px: number) => STRIP.from + (px - x0) / dx };
}

export function strip(s: State, api: Api) {
  const wrap = el("div.tb-strip");
  let geo: Geometry | null = null;
  requestAnimationFrame(() => {
    geo = drawStrip(wrap, s);
  });
  geo = drawStrip(wrap, s);
  // drag: the row's ripe window follows the finger (the sowing day whose middle sits under it); on release the weekends it
  // covers pull it onto the best day for them (the magnets)
  const at = (e: { clientX: number }) => {
    const r = wrap.getBoundingClientRect(),
      svg = wrap.querySelector("svg");
    const vw =
      svg instanceof SVGSVGElement && svg.viewBox.baseVal.width
        ? svg.viewBox.baseVal.width
        : r.width;
    return geo?.dayAt((e.clientX - r.left) * (vw / r.width)) ?? STRIP.from;
  };
  const move = (e: PointerEvent) => {
    const day = P.dayForRipe(s, ui.variety, at(e));
    if (day === ui.day) return;
    ui.day = day;
    ui.span = P.dragSpan(s, ui.variety, day);
    ui.ask = null;
    api.haptic(4);
    api.sound("tick", { pitch: 1.2 });
    cancelAnimationFrame(ui.raf);
    ui.raf = requestAnimationFrame(() => {
      geo = drawStrip(wrap, s);
      liveCrates(api.s());
    });
  };
  wrap.addEventListener("pointerdown", (e) => {
    ui.drag = e.pointerId;
    try {
      wrap.setPointerCapture(e.pointerId);
    } catch {
      /* a synthetic pointer */
    }
    move(e);
  });
  wrap.addEventListener("pointermove", (e) => {
    if (ui.drag === e.pointerId) move(e);
  });
  const end = (e: PointerEvent) => {
    if (ui.drag !== e.pointerId) return;
    ui.drag = null;
    if (ui.span) {
      ui.day = P.targetDay(s, ui.variety, ui.span);
      api.sound("pop");
      api.haptic(10);
    }
    ui.sig = "";
  };
  wrap.addEventListener("pointerup", end);
  wrap.addEventListener("pointercancel", end);
  return wrap;
}
