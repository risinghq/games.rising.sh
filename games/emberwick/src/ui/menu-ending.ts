import { entriesOf } from "../core/shared.js";
import { curly } from "./shared.js";
import { $ } from "../core/dom.js";
import { G, SPARK_TOTAL, hasFieldCheckpoint } from "../state.js";
import { QUESTS } from "../registry/quests.js";
import { HATS } from "../registry/items.js";

export const menuEndingUI = {
  // ---- ending ---------------------------------------------------------------------------------------------
  showEnding(e: { eyebrow?: string; title: string; text: string[] }) {
    $("endEyebrow").textContent = e.eyebrow || "An ending";
    $("endTitle").textContent = e.title;
    const t = $("endText");
    t.innerHTML = "";
    for (const para of e.text) {
      const p = document.createElement("p");
      p.textContent = curly(para);
      t.appendChild(p);
    }
    const st = $("endStats");
    st.innerHTML = "";
    const mins = Math.round(G.stats.play / 60);
    const errands = entriesOf(G.q).filter(
      ([k, v]: [string, number]) =>
        QUESTS[k]?.side && QUESTS[k].stages[v]?.done,
    ).length;
    for (const s of [
      `${G.sparks.length}/${SPARK_TOTAL} heartsparks`,
      `${G.hats.length}/${HATS.length} hats`,
      `${errands} errands run`,
      `${G.stats.gloam} gloam unravelled`,
      `${mins} min`,
    ]) {
      const sp = document.createElement("span");
      sp.textContent = s;
      st.appendChild(sp);
    }
    $("endAgain").hidden = !hasFieldCheckpoint();
    $("endAgain").title =
      "Go back to the edge of the Long Field and make the choice again";
    $("ending").hidden = false;
  },
};
