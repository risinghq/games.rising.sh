import { castSpellKey } from "../systems/input/actions.js";
import { SPELL_ICON, curly } from "./shared.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import { G, q } from "../state.js";
import { MAGIC, SPELLS, SPELL_ORDER } from "../core/magic-config.js";
import { QUESTS } from "../registry/quests.js";

export const hudUI = {
  // ---- spells -------------------------------------------------------------------------------------------
  buildSpellbar() {
    const wrap = $("spells");
    wrap.innerHTML = "";
    $("spellbar").hidden = !G.flags.lantern;
    for (const id of SPELL_ORDER) {
      const S = SPELLS[id];
      if (!S) continue;
      const b = document.createElement("button");
      b.className = "spell" + (G.spells[id] ? "" : " locked");
      b.dataset.spell = id;
      b.title = G.spells[id]
        ? `${S.name} (${S.key}) — ${S.desc}. Costs ${S.cost} flame.`
        : "Not yet learned. Draw from a new kind of fire.";
      b.innerHTML = `${G.spells[id] ? SPELL_ICON[id] : ""}<span class="key">${S.key}</span>${G.spells[id] ? `<span class="cost">${S.cost}</span><span class="nm">${S.name}</span>` : ""}<i class="cdv"></i>`;
      b.addEventListener("click", (e: MouseEvent) => {
        (e.currentTarget as HTMLElement).blur();
        castSpellKey(S.key);
      });
      wrap.appendChild(b);
    }
  },
  updateSpellbar() {
    if (!G.flags.lantern) return;
    const k = G.flame / G.flameMax;
    $("flameFill").style.width = (k * 100).toFixed(1) + "%";
    const n = G.flame.toFixed(G.flame < 10 ? 1 : 0);
    if (UI._fn !== n) {
      $("flameNum").textContent = `${Math.floor(G.flame)}/${G.flameMax}`;
      UI._fn = n;
    }
    for (const b of $("spells").children) {
      const id = (b as HTMLElement).dataset.spell!,
        S = SPELLS[id];
      if (!S || !G.spells[id]) continue;
      b.classList.toggle("poor", G.flame < S.cost);
      const cooldown = MAGIC.cd[id] ?? 0;
      const cd = cooldown > 0 ? cooldown / S.cd : 0;
      (b.lastElementChild as HTMLElement).style.setProperty(
        "--cd",
        (cd * 100).toFixed(0) + "%",
      );
    }
  },

  // ---- objective tracker ------------------------------------------------------------------------------
  updateTracker() {
    const tr = $("tracker");
    const tracked = G.track ? QUESTS[G.track] : undefined;
    const id =
      G.track && tracked && q(G.track) >= 0 && !tracked.stages[q(G.track)]?.done
        ? G.track
        : q("main") >= 0 && !QUESTS.main?.stages[q("main")]?.done
          ? "main"
          : null;
    const Q = id && QUESTS[id],
      st = id && Q ? Q.stages[q(id)] : undefined;
    if (!id || !Q || !st || !G.started || G.ending) {
      tr.hidden = true;
      return;
    }
    tr.hidden = false;
    $("trackTitle").textContent = Q.title;
    $("trackText").textContent = curly(
      typeof st.text === "function" ? st.text() : st.text,
    );
    UI.trackId = id;
  },
  trackTarget() {
    const id = UI.trackId;
    if (!id) return null;
    const st = QUESTS[id]?.stages[q(id)];
    if (!st || !st.at) return null;
    const t = typeof st.at === "function" ? st.at() : st.at;
    return t || null;
  },
};
