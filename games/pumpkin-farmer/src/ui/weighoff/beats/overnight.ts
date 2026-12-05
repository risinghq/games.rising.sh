// The night before: the eve, and the Night Watch minigame (catch the eyes in the corn before the pumpkins are scratched).
import { el } from "../../dom.js";
import {
  WO,
  L,
  UI,
  now,
  next,
  dispatch,
  haptic,
  proj,
  setPanel,
  head,
  pop,
  type BeatBuilder,
} from "../ctx.js";
import { sfx } from "../sound.js";
import type { State } from "../../../sim/types.js";
import type { WatchPair, WeighoffStep } from "../../../sim/state.js";

export const eve: BeatBuilder = (s: State, st: WeighoffStep) => {
  if (st.k !== "eve") return null;
  const y1 = s.clock.year === 1,
    heist = s.weighoff.heist,
    t0 = now();
  let giggled = false;
  setPanel(
    head("Sun Oct 25 · 9:00 pm", "The eve of the weigh-off"),
    el("p.wo-note", {
      text: heist ? L.eveNote.heist : y1 ? L.eveNote.y1 : L.eveNote.quiet,
    }),
  );
  return {
    fab: () => ({
      label: heist ? "Watch" : "Sleep",
      icon: heist ? "alert" : "moon",
      onTap: next,
    }),
    frame() {
      if (!giggled && now() - t0 > 1400 && (y1 || heist)) {
        giggled = true;
        sfx("giggle");
        const p = proj(-11.9, 0.7, 11.2);
        pop("hee hee", p.x, p.y - 20, "tiny");
      }
    },
  };
};

export const watch: BeatBuilder = (_s: State, st: WeighoffStep) => {
  if (st.k !== "watch") return null;
  const pairs = st.pairs || [],
    hits = new Set<number>(),
    btns = new Map<number, HTMLElement>(),
    done = new Set<number>(),
    shown = new Map<number, number>();
  let t0 = 0,
    sent = !!st.done;
  const bar = el("i"),
    score = el("span.wo-score", { text: "" });
  const intro = el("p.wo-note", { text: L.watch.hint });
  const defs = [
    st.flood && L.watch.flood,
    st.mavis && (st.nap ? L.watch.nap : L.watch.mavis),
    L.watch.biscuit,
  ].filter((d): d is string => !!d);
  setPanel(
    head("Night Watch", `${pairs.length} pairs of eyes`),
    intro,
    el("div.wo-timer", {}, bar),
    score,
    el(
      "div.wo-defs",
      {},
      defs.map((d) => el("span", { text: d })),
    ),
  );
  const caught = (p: WatchPair, by: string | null) => {
    done.add(p.k);
    UI.api?.R?.fx?.({ type: "weighoff/eyes", k: p.k, on: false, caught: !!by });
    btns.get(p.k)?.remove();
    btns.delete(p.k);
    const pr = proj(p.x, p.y, p.z);
    if (by) {
      pop(
        by === "you"
          ? "FLASH!"
          : by === "biscuit"
            ? "WOOF!"
            : by === "flood"
              ? "FLOODLIGHT!"
              : "MAVIS!",
        pr.x,
        pr.y - 30,
        "good",
      );
      sfx("flash");
      haptic(15);
    } else {
      pop("hee hee", pr.x, pr.y - 30, "bad");
      sfx("giggle");
    }
    const c = pairs.filter(
        (x) => done.has(x.k) && (hits.has(x.k) || x.auto),
      ).length,
      m = [...done].length - c;
    score.textContent = `Caught ${c} · missed ${m}`;
  };
  const finish = () => {
    if (sent) return;
    sent = true;
    const r = dispatch({ type: "weighoff/watch", hits: [...hits] });
    if (r?.ok) {
      const scratches = Number(r.scratches),
        misses = Number(r.misses);
      setPanel(
        head(
          "Night Watch",
          r.mustache
            ? "A mustache!"
            : scratches
              ? `${scratches} scratch${scratches > 1 ? "es" : ""}`
              : "Not a scratch",
        ),
        el("p.wo-note", {
          text: `Caught ${pairs.length - misses} of ${pairs.length}. ${misses <= WO.nightWatch.free ? "Two misses are free." : ""}`,
        }),
      );
    }
  };
  return {
    fab: () =>
      sent
        ? { label: "Sleep", icon: "moon", onTap: next }
        : t0
          ? null
          : {
              label: "Start",
              icon: "alert",
              onTap: () => {
                t0 = now();
                intro.textContent = L.watch.hint;
              },
            },
    frame() {
      if (!t0 || sent) return;
      const t = (now() - t0) / 1000;
      bar.style.width = `${Math.max(0, 100 - (t / st.seconds) * 100)}%`;
      for (const p of pairs) {
        if (done.has(p.k)) continue;
        if (t >= p.at && !btns.has(p.k)) {
          UI.api?.R?.fx?.({
            type: "weighoff/eyes",
            k: p.k,
            on: true,
            x: p.x,
            y: p.y,
            z: p.z,
          });
          const b = el("button.wo-eye", {
            "aria-label": `Eyes in the ${p.where}`,
            html: "<i></i><i></i>",
          });
          b.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!done.has(p.k)) {
              hits.add(p.k);
              caught(p, "you");
            }
          });
          UI.layer.append(b);
          btns.set(p.k, b);
          shown.set(p.k, t);
        }
        const b = btns.get(p.k);
        if (b) {
          const pr = proj(p.x, p.y, p.z);
          b.style.transform = `translate(${pr.x}px, ${pr.y}px)`;
        }
        // the window opens when the eyes actually show, so a hitchy frame never eats a pair
        const t1 = shown.get(p.k);
        if (t1 == null) continue;
        if (p.auto && t >= t1 + 0.45) caught(p, p.auto);
        else if (t >= t1 + p.vis) caught(p, null);
      }
      if (done.size === pairs.length || t >= st.seconds + 4) finish();
    },
    exit() {
      for (const b of btns.values()) b.remove();
    },
  };
};
