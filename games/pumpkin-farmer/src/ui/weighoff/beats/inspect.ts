// The Weighmaster's inspection: the lights dim for his flashlight, then the stamp and his words.
import { el } from "../../dom.js";
import {
  L,
  UI,
  now,
  next,
  haptic,
  setPanel,
  head,
  stamp,
  bubble,
  type BeatBuilder,
} from "../ctx.js";
import { entryOf } from "../../../sim/weighoff.js";

export const inspect: BeatBuilder = (s, st) => {
  if (st.k !== "inspect") return null;
  const e = entryOf(s, st.id),
    t0 = now();
  let stamped = false;
  UI.node?.classList.add("wo-dim");
  setPanel(
    head(`Inspection · ${e?.name || ""}`, "The flashlight"),
    el("p.wo-note", { text: "He circles her once. Nobody breathes." }),
  );
  return {
    fab: () =>
      stamped && now() - t0 > 3600
        ? { label: "Next", icon: "next", onTap: next }
        : null,
    frame() {
      if (stamped || now() - t0 < 2800) return;
      stamped = true;
      UI.node?.classList.remove("wo-dim");
      const pass = st.pass;
      setPanel(
        head(
          `Inspection · ${e?.name || ""}`,
          pass ? "Passed" : "Exhibition only",
        ),
        stamp(pass ? L.stamp.pass : L.stamp.exhibition, pass ? "good" : "bad"),
        bubble("weighmaster", (st.lines || []).join(" "), s),
      );
      UI.api?.sound(pass ? "thunk" : "foghorn");
      haptic(pass ? 30 : 60);
    },
    exit() {
      UI.node?.classList.remove("wo-dim");
    },
  };
};
