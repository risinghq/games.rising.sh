// The growth chart: this year's tape estimates, last year's as a dashed line, and today's mark.
import { hasFruit } from "../../sim/giant.js";
import type { Fruiting } from "../../sim/giant.js";
import type { State } from "../../sim/types.js";

export function chartSvg(s: State, p: Fruiting) {
  const W = 320,
    H = 140,
    pad = 26,
    last = s.giant.history.at(-1);
  const pts = p.measures.map((m) => ({ t: m.day - p.setDay, est: m.est })),
    old = last?.measures || [];
  const maxT = 120,
    maxW =
      Math.max(400, ...pts.map((m) => m.est), ...old.map((m) => m.est)) * 1.1;
  const x = (t: number) => pad + (t / maxT) * (W - pad - 6),
    y = (w: number) => H - 18 - (w / maxW) * (H - 30);
  const path = (list: readonly { t: number; est: number }[]) =>
    list
      .map(
        (m, i) => `${i ? "L" : "M"}${x(m.t).toFixed(1)} ${y(m.est).toFixed(1)}`,
      )
      .join(" ");
  const step = maxW > 1600 ? 500 : maxW > 800 ? 250 : 100,
    grid: string[] = [];
  for (let w = step; w < maxW; w += step)
    grid.push(
      `<line x1="${pad}" x2="${W - 4}" y1="${y(w)}" y2="${y(w)}" stroke="#ece7dc"/><text x="${pad - 4}" y="${y(w) + 3}" text-anchor="end">${w >= 1000 ? (w / 1000).toFixed(w % 1000 ? 2 : 0).replace(/0$/, "") + "k" : w}</text>`,
    );
  const today = hasFruit(p) ? Math.min(maxT, s.clock.day - p.setDay) : 0;
  return `<svg class="giant-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Growth chart of tape estimates">
    ${grid.join("")}<line x1="${pad}" x2="${W - 4}" y1="${H - 18}" y2="${H - 18}" stroke="#cfc8b8"/>
    ${[0, 30, 60, 90, 120].map((t) => `<text x="${x(t)}" y="${H - 5}" text-anchor="middle">${t}d</text>`).join("")}
    ${old.length > 1 ? `<path d="${path(old)}" fill="none" stroke="#a9b3ad" stroke-width="1.6" stroke-dasharray="4 3"/>` : ""}
    ${hasFruit(p) ? `<line x1="${x(today)}" x2="${x(today)}" y1="8" y2="${H - 18}" stroke="#f0d9c4" stroke-width="2"/>` : ""}
    ${pts.length > 1 ? `<path d="${path(pts)}" fill="none" stroke="#d9782d" stroke-width="2.2"/>` : ""}
    ${pts.map((m) => `<circle cx="${x(m.t).toFixed(1)}" cy="${y(m.est).toFixed(1)}" r="2.8" fill="#d9782d"/>`).join("")}
  </svg>`;
}
