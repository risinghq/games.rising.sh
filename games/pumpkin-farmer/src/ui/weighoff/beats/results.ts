// The results card: the weight against the chart, the ribbons, the banners, and the prize money one ledger row at a time.
import { el, icon, fmt } from "../../dom.js";
import {
  L,
  SC,
  UI,
  now,
  next,
  haptic,
  setPanel,
  head,
  stamp,
  ord,
  lb,
  type BeatBuilder,
} from "../ctx.js";
import { entryOf } from "../../../sim/weighoff.js";

export const results: BeatBuilder = (s, st) => {
  if (st.k !== "results") return null;
  document.body.classList.add("wo-results");
  const e = st.best ? entryOf(s, st.best) : null;
  const title = st.place
    ? `${ord(st.place)} Heaviest`
    : st.exhibition
      ? "Exhibition only"
      : e
        ? "Weighed"
        : "No entry this year";
  const items = el("div.wo-prizes"),
    ePct = e?.pct ?? NaN;
  setPanel(
    head(`Results · Year ${s.clock.year}`, title),
    e
      ? el(
          "div.wo-big",
          {},
          el("b", { text: lb(e.W) }),
          el("span", {
            text: `${e.name} · ${ePct >= 0 ? "+" : "−"}${Math.abs(ePct * 100).toFixed(1)}% vs chart`,
          }),
        )
      : el("p.wo-note", { text: L.noEntry }),
    st.prettyPlace
      ? el("p.wo-note", { text: `${ord(st.prettyPlace)} Prettiest.` })
      : null,
    el(
      "div.wo-banners",
      {},
      st.record ? stamp(L.stamp.record, "gold") : null,
      st.pb ? stamp(L.stamp.pb, "good") : null,
      st.crown ? stamp("DOUBLE CROWN", "gold") : null,
    ),
    items,
    st.seeds
      ? el("p.wo-seeds", {
          html: `${icon("pumpkin", "s")}<span>${st.seeds}</span>`,
        })
      : null,
  );
  let k = 0;
  const t0 = now();
  return {
    fab: () => ({ label: "Onward", icon: "next", onTap: next }),
    frame() {
      while (k < st.prizes.length && now() - t0 > 700 + k * 450) {
        const p = st.prizes[k++];
        if (!p) break;
        items.append(
          el(
            "div.ledger-row.wo-prize",
            {},
            el("span", { text: p.label }),
            el("span.v", { text: fmt.money(p.amount) }),
          ),
        );
        UI.api?.sound("ching", { pitch: 1 + k * 0.05 });
        haptic(10);
        UI.api?.R?.fx?.({ type: "coins", amount: p.amount, x: SC.x, z: SC.z });
        if (k === st.prizes.length)
          items.append(
            el(
              "div.ledger-total",
              {},
              el("span", { text: "Prize money" }),
              el("span.num", { text: fmt.money(st.total) }),
            ),
          );
      }
    },
    exit() {
      document.body.classList.remove("wo-results");
    },
  };
};
