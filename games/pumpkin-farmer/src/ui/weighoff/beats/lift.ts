// The lift: the HEAVE minigame. A ring closes on the pumpkin; tapping as it closes grades each beat, and the grades go to
// the sim as one action. Forklift and ring cases play themselves.
import { el, icon, bump } from "../../dom.js";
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
import { entryOf } from "../../../sim/weighoff.js";
import type { Grade } from "../../../sim/state.js";

const LIFT = { x: -16.4, z: 13.6 };
const grade = (dt: number): Grade =>
  Math.abs(dt) <= WO.lift.perfect
    ? "perfect"
    : Math.abs(dt) <= WO.lift.good
      ? "good"
      : "wobble";

export const lift: BeatBuilder = (s, st) => {
  if (st.k !== "lift") return null;
  const e = entryOf(s, st.id),
    grades: Grade[] = [];
  let phase = st.done ? "done" : st.auto ? "auto" : "ready",
    beat = -1,
    b0 = 0,
    tapped = false;
  const t0 = now();
  const ring = el("div.wo-ring", {}, el("i.target"), el("i.closer"));
  const heave = el("button.btn.primary.wo-heave", {
    html: `${icon("pumpkin")}<span>HEAVE!</span>`,
  });
  // the count is the real one: Officer Mavis playing dead mid-lift adds a fifth beat
  const nBeats = st.beats || 4,
    words =
      ["", "One", "Two", "Three", "Four", "Five", "Six"][nBeats] ||
      String(nBeats);
  const info = el("p.wo-note", {
    text:
      st.auto === "forklift"
        ? L.lift.forklift
        : st.auto === "ring"
          ? L.lift.ring
          : `Tap HEAVE as the ring closes on her. ${words} good beats${st.mavisAt >= 0 ? " (Mavis is on the rope)" : ""}.`,
  });
  const marks = el(
    "div.wo-marks",
    {},
    Array.from({ length: st.beats || 4 }, () => el("i")),
  );
  UI.layer.append(ring);
  ring.hidden = true;
  setPanel(
    head(
      `The lift · ${e?.name || "your giant"}`,
      st.auto ? "Easy does it" : "HEAVE!",
    ),
    info,
    st.auto ? null : marks,
    st.auto ? null : heave,
  );
  const heaveTxt = (t: string) => {
    const sp = heave.querySelector("span");
    if (sp) sp.textContent = t;
  };
  const settle = (g: Grade) => {
    grades.push(g);
    marks.children[beat]?.classList.add(g);
    const p = proj(LIFT.x, 1.2, LIFT.z);
    pop(
      g === "perfect" ? "PERFECT!" : g === "good" ? "GOOD!" : "WOBBLE!",
      p.x,
      p.y - 60,
      g === "wobble" ? "bad" : "good",
    );
    pop(L.lift.chant, p.x + (beat % 2 ? 70 : -70), p.y - 10, "chant");
    UI.api?.sound("chant", { pitch: 1 + beat * 0.06 });
    sfx("heave");
    haptic(g === "wobble" ? 40 : 18);
    UI.api?.R?.fx?.({ type: "weighoff/beat", k: beat, n: st.beats, grade: g });
    if (beat === st.mavisAt) UI.api?.toast(L.lift.mavis, "event", "alert");
    ring.classList.remove("hit");
    void ring.offsetWidth;
    ring.classList.add("hit");
  };
  const tap = (ev: PointerEvent) => {
    ev?.preventDefault?.();
    if (phase === "ready") {
      phase = "beats";
      beat = 0;
      b0 = now() + WO.lift2.lead * 1000;
      tapped = false;
      ring.hidden = false;
      return;
    }
    if (phase !== "beats" || tapped || now() < b0 - 500) return;
    tapped = true;
    settle(grade((now() - b0 - st.ring * 1000) / 1000));
    bump(heave);
  };
  heave.addEventListener("pointerdown", tap);
  const send = () => {
    phase = "done";
    ring.hidden = true;
    const r = dispatch({
      type: "weighoff/heave",
      plot: st.plot,
      beats: grades,
    });
    if (r?.ok)
      setPanel(
        head(
          "The lift",
          r.crack
            ? "Crack!"
            : r.scuff
              ? "A scuff"
              : r.perfect
                ? "Textbook!"
                : "On the scale",
        ),
        el("p.wo-note", {
          text: r.crack
            ? L.heave.crack
            : r.scuff
              ? L.heave.scuff
              : r.perfect
                ? L.heave.perfect
                : L.heave.good,
        }),
        el(
          "div.wo-marks",
          {},
          (Array.isArray(r.grades) ? r.grades : []).map((g) =>
            el("i", { class: String(g) }),
          ),
        ),
      );
  };
  return {
    fab: () =>
      phase === "done" || (phase === "auto" && now() - t0 > 2400)
        ? { label: "Next", icon: "next", onTap: next }
        : null,
    frame() {
      if (phase === "ready") heaveTxt("Ready? Tap!");
      if (phase !== "beats") return;
      heaveTxt("HEAVE!");
      const p = proj(LIFT.x, 0.9, LIFT.z),
        dur = st.ring * 1000,
        k = (now() - b0) / dur;
      ring.style.transform = `translate(${p.x}px, ${p.y}px)`;
      ring.style.setProperty("--k", Math.max(0, Math.min(1.4, k)).toFixed(3));
      ring.style.opacity = k < -0.3 ? "0" : "1";
      if (!tapped && now() - b0 - dur > WO.lift.good * 1000) {
        tapped = true;
        settle("wobble");
      }
      if (
        tapped &&
        now() - b0 - dur > WO.lift.good * 1000 + WO.lift2.gap * 1000
      ) {
        if (grades.length >= st.beats) {
          send();
          return;
        }
        beat++;
        tapped = false;
        b0 = now() + 120;
      }
    },
    exit() {
      ring.remove();
    },
  };
};
