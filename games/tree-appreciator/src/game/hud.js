import { facing, project } from "./camera.js";
import { Game, SVGNS, el } from "./state.js";
import { RNG, TAU, clamp, fmtInt, hashStr, pad3 } from "../util.js";

/* ---------------- scoring + interface ---------------- */
export function addScore(n) {
  const before = Game.save.score;
  Game.save.score = Math.max(0, Game.save.score + n);
  Game.levelScore += Game.save.score - before;
  renderScore(true);
}
export function renderScore(bump) {
  el.score.textContent = fmtInt(Game.save.score);
  if (bump) {
    el.score.classList.remove("bump");
    void el.score.offsetWidth;
    el.score.classList.add("bump");
  }
}
export const LEAF_SVG =
  '<svg viewBox="0 0 24 24"><path class="lf" d="M12 2.6C17.6 6.1 19.1 11.2 16.7 15.9 15.3 18.7 12 21.6 12 21.6S8.7 18.7 7.3 15.9C4.9 11.2 6.4 6.1 12 2.6Z"/><path d="M12 7v14" fill="none" stroke="currentColor" stroke-width="1" opacity=".45"/></svg>';
export function renderProgress() {
  const L = Game.level;
  if (!L) return;
  const n = L.diffs.length;
  el.leafmarks.innerHTML = L.diffs
    .map(
      (d, i) =>
        `<span class="${i < Game.found ? "on" : ""}">${LEAF_SVG}</span>`,
    )
    .join("");
  el.progText.innerHTML = `${Game.found} of ${n} <span class="of">noticed</span>`;
}
export function renderHints() {
  const h = Game.save.hints;
  el.seeds.innerHTML = Array.from(
    { length: 5 },
    (_, i) => `<i class="${i < h ? "" : "off"}"></i>`,
  ).join("");
  el.hint.setAttribute("aria-label", `Hint, ${h} left`);
  el.hintLbl.textContent = "Hint";
  el.seeds.hidden = false;
  el.hint.classList.remove("is-next");
}
export function renderSpecimen() {
  const L = Game.level;
  if (!L) return;
  el.specNo.textContent = "No. " + pad3(L.no);
  el.specName.innerHTML = `<i>${L.names.latin}</i> ‘${L.names.cultivar}’`;
  el.specCommon.textContent = `${L.names.common} · ${L.names.locality}`;
}
export function toast(html, cls = "", ms = 3200) {
  const t = document.createElement("div");
  t.className = "toast " + cls;
  t.innerHTML = html;
  el.toasts.appendChild(t);
  while (el.toasts.children.length > 2) el.toasts.firstChild.remove();
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 520);
  }, ms);
}
export function toastPlain(text, ms = 2600) {
  toast(
    `<span class="t-text" style="color:var(--ink)">${text}</span>`,
    "plain",
    ms,
  );
}
export function showCoach() {
  const n = Game.level.diffs.length;
  el.coachText.textContent = `${["Zero", "One", "Two", "Three", "Four", "Five"][n] || n} small things differ between them. Tap one in either tree when you spot it.`;
  el.coach.hidden = false;
}
export function hideCoach() {
  el.coach.hidden = true;
}

/* marks drawn around noticed differences */
export function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function inkPath(seed) {
  const r = new RNG(seed),
    start = r.range(0, TAU),
    over = r.range(0.35, 0.6),
    N = 44;
  const w1 = r.range(0, 6),
    w2 = r.range(0, 6),
    sx = r.range(1.0, 1.1),
    sy = r.range(0.86, 0.96);
  let d = "";
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      a = start + t * (TAU + over);
    const rr =
      1 + 0.045 * Math.sin(a * 2 + w1) + 0.03 * Math.sin(a * 3 + w2) + t * 0.1;
    d +=
      (i ? "L" : "M") +
      (Math.cos(a) * rr * sx).toFixed(3) +
      " " +
      (Math.sin(a) * rr * sy).toFixed(3);
  }
  return d;
}
export function addMark(d) {
  const path = inkPath(hashStr(d.kind + ":" + Game.level.no));
  d.mk = {};
  for (const side of ["A", "B"]) {
    const svg = side === "A" ? el.mA : el.mB;
    const g = svgEl("g", { class: "mk" }, svg);
    const ring = svgEl("g", {}, g);
    const halo = svgEl(
      "path",
      { d: path, class: "mk-halo mk-draw", pathLength: "1" },
      ring,
    );
    const ink = svgEl(
      "path",
      { d: path, class: "mk-ink mk-draw", pathLength: "1" },
      ring,
    );
    const badge = svgEl("g", {}, g);
    svgEl("circle", { r: "11.5", class: "mk-badge" }, badge);
    const tx = svgEl("text", { class: "mk-letter", y: "0.5" }, badge);
    tx.textContent = d.letter;
    d.mk[side] = { g, ring, badge, halo, ink, lastR: 0 };
  }
}
export function clearMarks() {
  el.mA.innerHTML = "";
  el.mB.innerHTML = "";
  if (Game.level) for (const d of Game.level.diffs) d.mk = null;
  Game.hintEls = null;
}
export function updateMarks(side, rect) {
  const L = Game.level;
  if (
    L &&
    (Game.mode === "play" ||
      Game.mode === "done" ||
      Game.mode === "admire" ||
      Game.mode === "card")
  ) {
    for (const d of L.diffs) {
      if (!d.found || !d.mk) continue;
      const s = project(d.anchor, d.radius, rect),
        m = d.mk[side];
      const r = clamp(s.r * 1.08, 18, 240);
      m.g.setAttribute(
        "transform",
        `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`,
      );
      m.ring.setAttribute("transform", `scale(${r.toFixed(1)})`);
      if (Math.abs(m.lastR - r) > 0.5) {
        m.lastR = r;
        m.halo.style.strokeWidth = (6.5 / r).toFixed(4);
        m.ink.style.strokeWidth = (3.2 / r).toFixed(4);
      }
      m.badge.setAttribute(
        "transform",
        `translate(${(r * 0.76).toFixed(1)} ${(-r * 0.7).toFixed(1)})`,
      );
      m.g.classList.toggle("back", facing(d.anchor) < -0.25);
      m.g.style.display = s.vis ? "" : "none";
    }
  }
  // hint ring
  const H = Game.hint;
  if (H && Game.time < H.until && Game.mode === "play") {
    if (!Game.hintEls) Game.hintEls = {};
    if (!Game.hintEls[side]) {
      const svg = side === "A" ? el.mA : el.mB;
      const g = svgEl("g", {}, svg);
      svgEl("circle", { r: "1", class: "hintwash" }, g);
      svgEl("circle", { r: "1", class: "hintring" }, g);
      Game.hintEls[side] = g;
    }
    const s = project(H.c, H.r, rect);
    const pulse = 1 + 0.05 * Math.sin(Game.time * 5);
    const rr = Math.max(60, s.r) * pulse;
    const g = Game.hintEls[side];
    g.setAttribute(
      "transform",
      `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) scale(${rr.toFixed(1)})`,
    );
    const ring = g.lastChild;
    ring.style.strokeWidth = (2 / rr).toFixed(4);
    ring.style.strokeDasharray = `${(6 / rr).toFixed(4)} ${(9 / rr).toFixed(4)}`;
    g.style.opacity = String(clamp((H.until - Game.time) / 0.8, 0, 1));
  } else if (Game.hintEls && Game.hintEls[side]) {
    Game.hintEls[side].remove();
    Game.hintEls[side] = null;
    if (!Game.hintEls.A && !Game.hintEls.B) {
      Game.hintEls = null;
      if (H && Game.time >= H.until) Game.hint = null;
    }
  }
}
