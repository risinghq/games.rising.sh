import { entriesOf, qsaAll } from "../core/shared.js";
import { renderer } from "../registry/scene.js";
import { curly } from "./shared.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import { G, SPARK_TOTAL, q } from "../state.js";
import { SPELLS, SPELL_ORDER } from "../core/magic-config.js";
import { QUESTS } from "../registry/quests.js";
import { HATS, ITEMS, SPARK_NAMES } from "../registry/items.js";

const SOURCE: Record<string, string> = {
  hearth: "a hearth",
  forge: "a forge",
  candle: "old candles",
  wisp: "a wisp",
};

// the main story first, then open quests before finished ones
function questOrder() {
  const finished = (k: string) => (QUESTS[k]?.stages[q(k)]?.done ? 1 : 0);
  return Object.keys(QUESTS)
    .filter((k) => q(k) >= 0)
    .sort((a, b) =>
      a === "main" ? -1 : b === "main" ? 1 : finished(a) - finished(b),
    );
}

function questLabel(side: boolean | undefined, tracked: boolean) {
  const kind = side ? "errand" : "the story";
  return `${kind} · ${tracked ? "tracked" : "click to track"}`;
}

// the last six stage logs the player has already passed
function pastLog(id: string, s: number) {
  const past = [];
  for (const ps of QUESTS[id]?.stages.slice(0, s) ?? []) {
    if (ps.log) past.push(ps.log);
  }
  if (!past.length) return null;
  const ul = document.createElement("ul");
  for (const l of past.slice(-6)) {
    const li = document.createElement("li");
    li.textContent = curly(l);
    ul.appendChild(li);
  }
  return ul;
}

function questCard(id: string) {
  const Q = QUESTS[id],
    s = q(id),
    st = Q?.stages[s];
  if (!Q || !st) return null;
  const done = !!st.done,
    tracked = UI.trackId === id;
  const d = document.createElement("div");
  d.className = "jq" + (tracked ? " tracked" : "") + (done ? " done" : "");
  const h = document.createElement("h4");
  h.textContent = Q.title;
  const sm = document.createElement("small");
  sm.textContent = done ? "done" : questLabel(Q.side, tracked);
  h.appendChild(sm);
  d.appendChild(h);
  const p = document.createElement("p");
  p.textContent = curly(typeof st.text === "function" ? st.text() : st.text);
  d.appendChild(p);
  const ul = pastLog(id, s);
  if (ul) d.appendChild(ul);
  if (!done)
    d.addEventListener("click", () => {
      G.track = id;
      UI.updateTracker();
      UI.openJournal();
    });
  return d;
}

function line(left: string, right: string) {
  const e = document.createElement("div");
  e.className = "jline";
  e.innerHTML = `<span>${left}</span><span>${right}</span>`;
  return e;
}

function fillLantern(jl: HTMLElement) {
  if (!G.flags.lantern) {
    jl.innerHTML = '<div class="jline"><span>No lantern yet.</span></div>';
    return;
  }
  jl.appendChild(line("Flame", `${Math.floor(G.flame)} / ${G.flameMax}`));
  for (const id of SPELL_ORDER) {
    const S = SPELLS[id],
      known = G.spells[id];
    if (!S) continue;
    jl.appendChild(
      line(
        `${S.key}. ${known ? S.name : "—"}`,
        known ? S.desc : "draw from " + SOURCE[S.kind],
      ),
    );
  }
}

function fillSparks(js: HTMLElement) {
  js.appendChild(
    line("Carried in your lantern", `${G.sparks.length} of ${SPARK_TOTAL}`),
  );
  for (const s of G.sparks)
    js.appendChild(line(`✦ ${SPARK_NAMES[s] || s}`, ""));
}

function fillFinds(jf: HTMLElement) {
  jf.appendChild(line("Orrin’s hats", `${G.hats.length} of ${HATS.length}`));
  for (const h of G.hats) {
    const H = HATS.find((x) => x.id === h);
    if (H) jf.appendChild(line(H.name, H.note));
  }
  for (const [k, v] of entriesOf(G.items))
    if (v && ITEMS[k]) jf.appendChild(line(ITEMS[k].name, ITEMS[k].note));
}

function refill(id: string, fill: (el: HTMLElement) => void) {
  const el = $(id);
  el.innerHTML = "";
  fill(el);
}

export const journalUI = {
  // ---- journal ------------------------------------------------------------------------------------------
  modalOpen() {
    return [...qsaAll(".modal")].some((m) => !m.hidden);
  },
  closeModals() {
    for (const m of qsaAll(".modal")) m.hidden = true;
    UI.paused = false;
    renderer.domElement.focus?.({ preventScroll: true });
  },
  openJournal() {
    UI.closeModals();
    UI.paused = true;
    refill("jQuests", (jq) => {
      for (const id of questOrder()) {
        const card = questCard(id);
        if (card) jq.appendChild(card);
      }
    });
    refill("jLantern", fillLantern);
    refill("jSparks", fillSparks);
    refill("jFinds", fillFinds);
    $("journal").hidden = false;
  },
};
