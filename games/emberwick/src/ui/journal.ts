import { entriesOf, qsaAll } from "../core/shared.js";
import { renderer } from "../world/scene.js";
import { $, curly } from "./shared.js";
import { UI } from "./compose.js";
import { G, SPARK_TOTAL, q } from "../state.js";
import { SPELLS, SPELL_ORDER } from "../magic/magic-types-config.js";
import { QUESTS } from "../story/quests/book.js";
import { HATS, ITEMS, SPARK_NAMES } from "../story/quests/items.js";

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
    const jq = $("jQuests");
    jq.innerHTML = "";
    const ids = Object.keys(QUESTS)
      .filter((k) => q(k) >= 0)
      .sort((a, b) =>
        a === "main"
          ? -1
          : b === "main"
            ? 1
            : (QUESTS[a].stages[q(a)]?.done ? 1 : 0) -
              (QUESTS[b].stages[q(b)]?.done ? 1 : 0),
      );
    for (const id of ids) {
      const Q = QUESTS[id],
        s = q(id),
        st = Q.stages[s],
        done = !!st?.done;
      const d = document.createElement("div");
      d.className =
        "jq" + (UI.trackId === id ? " tracked" : "") + (done ? " done" : "");
      const h = document.createElement("h4");
      h.textContent = Q.title;
      const sm = document.createElement("small");
      sm.textContent = done
        ? "done"
        : Q.side
          ? UI.trackId === id
            ? "errand · tracked"
            : "errand · click to track"
          : UI.trackId === id
            ? "the story · tracked"
            : "the story · click to track";
      h.appendChild(sm);
      d.appendChild(h);
      const p = document.createElement("p");
      p.textContent = curly(
        typeof st.text === "function" ? st.text() : st.text,
      );
      d.appendChild(p);
      const past = [];
      for (let i = 0; i < s; i++) {
        const ps = Q.stages[i];
        if (ps && ps.log) past.push(ps.log);
      }
      if (past.length) {
        const ul = document.createElement("ul");
        for (const l of past.slice(-6)) {
          const li = document.createElement("li");
          li.textContent = curly(l);
          ul.appendChild(li);
        }
        d.appendChild(ul);
      }
      if (!done)
        d.addEventListener("click", () => {
          G.track = id;
          UI.updateTracker();
          UI.openJournal();
        });
      jq.appendChild(d);
    }
    const jl = $("jLantern");
    jl.innerHTML = "";
    if (!G.flags.lantern)
      jl.innerHTML = '<div class="jline"><span>No lantern yet.</span></div>';
    else {
      const l = document.createElement("div");
      l.className = "jline";
      l.innerHTML = `<span>Flame</span><span>${Math.floor(G.flame)} / ${G.flameMax}</span>`;
      jl.appendChild(l);
      for (const id of SPELL_ORDER) {
        const S = SPELLS[id],
          e = document.createElement("div");
        e.className = "jline";
        e.innerHTML = `<span>${S.key}. ${G.spells[id] ? S.name : "—"}</span><span>${G.spells[id] ? S.desc : "draw from " + ({ hearth: "a hearth", forge: "a forge", candle: "old candles", wisp: "a wisp" } as Record<string, string>)[S.kind]}</span>`;
        jl.appendChild(e);
      }
    }
    const js = $("jSparks");
    js.innerHTML = "";
    const sl = document.createElement("div");
    sl.className = "jline";
    sl.innerHTML = `<span>Carried in your lantern</span><span>${G.sparks.length} of ${SPARK_TOTAL}</span>`;
    js.appendChild(sl);
    for (const s of G.sparks) {
      const e = document.createElement("div");
      e.className = "jline";
      e.innerHTML = `<span>✦ ${SPARK_NAMES[s] || s}</span><span></span>`;
      js.appendChild(e);
    }
    const jf = $("jFinds");
    jf.innerHTML = "";
    const hl = document.createElement("div");
    hl.className = "jline";
    hl.innerHTML = `<span>Orrin’s hats</span><span>${G.hats.length} of ${HATS.length}</span>`;
    jf.appendChild(hl);
    for (const h of G.hats) {
      const H = HATS.find((x) => x.id === h);
      if (!H) continue;
      const e = document.createElement("div");
      e.className = "jline";
      e.innerHTML = `<span>${H.name}</span><span>${H.note}</span>`;
      jf.appendChild(e);
    }
    for (const [k, v] of entriesOf(G.items))
      if (v && ITEMS[k]) {
        const e = document.createElement("div");
        e.className = "jline";
        e.innerHTML = `<span>${ITEMS[k].name}</span><span>${ITEMS[k].note}</span>`;
        jf.appendChild(e);
      }
    $("journal").hidden = false;
  },
};
