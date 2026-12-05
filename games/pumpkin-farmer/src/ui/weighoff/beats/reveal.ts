// YOUR reveal (never skippable, ~22 s; design §8 beat table): the card read, flickering digits, the count with the crowd
// chanting each hundred, the crawl past the chart, the lock, then the stamps and the Weighmaster's verdict.
import { el } from "../../dom.js";
import {
  WO,
  L,
  SC,
  UI,
  now,
  next,
  haptic,
  proj,
  readout,
  setPanel,
  head,
  stamp,
  bubble,
  pop,
  spectator,
  easeOut,
  ord,
  lb,
  estHidden,
  type WoBeat,
} from "../ctx.js";
import { sfx } from "../sound.js";
import { reveal } from "../board.js";
import { entryOf } from "../../../sim/weighoff.js";
import { commas } from "../../../sim/genetics.js";
import { LINES } from "../../../sim/story.js";
import type { State } from "../../../sim/types.js";
import type { WeighoffStepOf } from "../../../sim/state.js";

const WM_LINES: Record<string, string> = LINES.weighmaster;
const H = [
  "",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
  "ELEVEN",
  "TWELVE",
  "THIRTEEN",
  "FOURTEEN",
  "FIFTEEN",
  "SIXTEEN",
  "SEVENTEEN",
  "EIGHTEEN",
  "NINETEEN",
];
// the crowd chants each hundred: "NINE HUN-DRED!", "ONE THOU-SAND!", "TWELVE HUN-DRED!"
const chantOf = (v: number) =>
  v % 1000 === 0
    ? `${H[v / 1000]} THOU-SAND!`
    : `${H[Math.floor(v / 100)] || commas(v)} HUN-DRED!`;
const pctText = (pct: number) =>
  `${pct >= 0 ? "+" : "−"}${Math.abs(pct * 100).toFixed(1)}%`;
const flickerDigits = () =>
  String(1000 + Math.floor(Math.random() * 9000)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
// ms into the reveal where each phase starts
const AT = { read: 3000, flicker: 6000, count: 13000 };

export function yourReveal(
  s: State,
  st: WeighoffStepOf<"weigh">,
): WoBeat | null {
  const e = entryOf(s, st.id);
  if (!e) return null;
  const W = e.W ?? NaN,
    E = e.chart || W,
    ex = !!e.exhibition,
    t0 = now();
  const crawlFrom = Math.round(W * WO.reveal.countTo);
  const crawlMs = Math.min(
    5500,
    Math.max(2500, (W - crawlFrom) * WO.reveal.crawlMs),
  );
  const crawlEnd = AT.count + crawlMs,
    stall = W < E ? WO.reveal2.stall : 0,
    lockAt = crawlEnd + stall;
  const digits = el("div.wo-digits.big", { text: "0" }),
    chart = el("div.wo-chart", { text: `Chart ${estHidden(E)}` });
  const box = el(
    "div.wo-weigh.mine",
    {},
    el(
      "div.wo-placard",
      {},
      el("b", { text: `'${e.name}'` }),
      el("span", { text: `Grower ${s.meta.surname}` }),
      chart,
    ),
    el("div.wo-readout", {}, digits, el("small", { text: "LB" })),
  );
  const extra = el("div.wo-stamps"),
    read = bubble("weighmaster", st.read, s);
  setPanel(head("The Heaviest", "Your giant"), read, box, extra);
  UI.api?.R?.fx?.({ type: "weighoff/reveal", phase: "read" });
  sfx("drum");
  let shown = 0,
    flashed = false,
    locked = false,
    after = 0,
    lastFlicker = -1,
    hundred = -1;
  const set = (v: number) => {
    const t = commas(v);
    if (t !== digits.textContent) {
      digits.textContent = t;
      readout(v);
    }
  };

  const hush = (t: number) => {
    const p = proj(-18.4, 1.6, 14.2);
    if (!shown && t > 600) {
      shown = 1;
      pop("shhh...", p.x, p.y, "tiny");
    }
  };
  const flicker = (t: number) => {
    if (((t / 70) | 0) === lastFlicker) return;
    lastFlicker = (t / 70) | 0;
    digits.textContent = flickerDigits();
    readout(digits.textContent);
    sfx("digit");
  };
  const count = (t: number) => {
    if (shown < 2) {
      shown = 2;
      UI.api?.R?.fx?.({ type: "weighoff/reveal", phase: "count" });
    }
    const v = Math.round(
      crawlFrom * easeOut((t - AT.flicker) / (AT.count - AT.flicker)),
    );
    set(v);
    const h = Math.floor(v / 100);
    if (h > hundred && h >= 1) {
      hundred = h;
      const p = proj(-18.2, 1.8, 14.0);
      pop(chantOf(h * 100), p.x + (h % 2 ? 40 : -40), p.y - 10, "chant");
      UI.api?.sound("chant", { pitch: 0.9 + h * 0.03 });
      haptic(WO.reveal2.hundredHaptic);
    }
  };
  const crawl = (t: number) => {
    const v = Math.min(
      W,
      crawlFrom + Math.floor(((t - AT.count) / crawlMs) * (W - crawlFrom)),
    );
    set(v);
    if (!flashed && v >= E && W >= E) {
      flashed = true;
      chart.textContent = `Chart ${lb(E)}`;
      chart.classList.add("hit");
      pop(L.stamp.chart, innerWidth / 2, innerHeight * 0.32, "big");
      haptic(25);
      UI.api?.sound("plink", { pitch: 1.4 });
    }
    if (((t / 40) | 0) % 2) sfx("digit");
  };
  const miss = () => {
    set(W);
    if (!flashed) {
      flashed = true;
      chart.textContent = `Chart ${lb(E)}`;
      chart.classList.add("miss");
    }
  };
  const lock = () => {
    locked = true;
    set(W);
    reveal(e.id);
    // the reveal photo for the Crier and the scrapbook: the digits locked, the instant before Marlene rolls in (or the
    // golden light breaks), in the day's own fog
    try {
      const url = UI.api?.R?.photo?.(
        WO.photo.w,
        WO.photo.h,
        "image/jpeg",
        0.85,
        { crisp: true, focus: { x: SC.x, y: 1.4, z: SC.z }, tight: 0.72 },
      );
      if (url) UI.api?.photo.save(s.clock.year, url);
    } catch {
      /* best effort */
    }
    const pct = e.pct ?? NaN,
      heavy = !ex && pct >= 0,
      light = !ex && pct < 0;
    UI.api?.R?.fx?.({
      type: "weighoff/reveal",
      phase: "lock",
      heavy,
      light,
      exhibition: ex,
    });
    UI.api?.sound("thunk");
    haptic(45);
    extra.append(
      stamp(
        ex
          ? L.stamp.exhibition
          : `${pctText(pct)} ${heavy ? L.stamp.heavy : L.stamp.light}`,
        ex ? "bad" : heavy ? "good" : "warn",
      ),
    );
    if (ex) UI.api?.sound("foghorn");
    else sfx(heavy ? "fanfare" : "wahwah");
    setTimeout(() => spectator(s, e), 900);
  };
  const afterLock = (ta: number) => {
    if (after === 0 && ta > 1200) {
      after = 1;
      if (st.record) {
        extra.append(stamp(L.stamp.record, "gold"));
        sfx("fanfare");
        haptic(60);
      } else if (st.pb) {
        extra.append(stamp(L.stamp.pb, "good"));
        UI.api?.sound("ching");
      }
      const pl = (st.standings || []).find((x) => x.id === e.id)?.place;
      if (pl) extra.append(el("span.wo-sofar", { text: `${ord(pl)} so far` }));
    }
    if (after === 1 && ta > 2200) {
      after = 2;
      if (st.verdict)
        read.replaceWith(bubble("weighmaster", WM_LINES[st.verdict], s));
    }
    if (after === 2 && ta > 3000) {
      after = 3;
      UI.api?.R?.fx?.({ type: "weighoff/reveal", phase: "hold" });
    }
  };

  return {
    fab: () =>
      after >= 3 ? { label: "Next", icon: "next", onTap: next } : null,
    frame() {
      const t = now() - t0;
      if (t < AT.read) hush(t);
      else if (t < AT.flicker) flicker(t);
      else if (t < AT.count) count(t);
      else if (t < crawlEnd) crawl(t);
      else if (t < lockAt) miss();
      else if (!locked) lock();
      else afterLock(t - lockAt);
    },
    exit() {
      UI.api?.R?.fx?.({ type: "weighoff/reveal", phase: "done" });
    },
  };
}
