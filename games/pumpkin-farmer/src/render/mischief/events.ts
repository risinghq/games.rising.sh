// The fx events this view answers: a ✦ tap, a startle, a whistle, a kelp delivery.
import { MISCHIEF_ENTRY as ENTRY } from "../../sim/layout.js";
import type { Kit, FxEvent } from "../types.js";
import type { Stage } from "./stage.js";
import type { Dig } from "./dig.js";
import { LOOK_DELAY } from "./motion.js";

const LOOK_KEY: Record<string, string> = {
  seal_haulout: "seal",
  otter_look: "otter",
  possum_nap: "possum",
  skunk_shade: "skunk",
  pamela: "pamela",
};

interface Parts {
  dig: Dig;
  herd: { start(): void };
  courier: { start(): void };
}

export function createEvents(
  K: Kit,
  stage: Stage,
  { dig, herd, courier }: Parts,
) {
  const { fx } = K,
    later = (f: () => void) => setTimeout(f, LOOK_DELAY * 1000);

  function look(ev: Extract<FxEvent, { type: "mischief/look" }>) {
    const key = LOOK_KEY[ev.id];
    for (const k of key === "skunk" ? ["skunk", "kit1", "kit2"] : [key]) {
      if (k == null) continue;
      const a = stage.actors.get(k);
      if (!a) continue;
      a.look = 0;
      // The ✦ goes up as she sets off, so a quick tap can beat her there (Pamela trots ~9 s from the fence): the camera's
      // glide brings her to her spot, so the close frame has her in it, doing her thing (rulings R4).
      if (a.state === "in" && a.tx != null && a.tz != null) {
        fx.dust?.(a.pos.x, a.pos.z);
        a.pos.set(a.tx, 0, a.tz);
        a.vel = 0;
      }
    }
    if (ev.id === "biscuit_dig") {
      dig.look();
      later(() => fx.sparkle?.(ev.x, 0.5, ev.z, 10));
      if (K.cast?.biscuit) later(() => K.cast.biscuit.trick("hop"));
    }
    if (ev.id === "swarm_look") later(() => fx.sparkle?.(ev.x, 2.8, ev.z, 12));
    // Pamela looks up from the bramble and tosses her head: "Mehh." (her bubble says it)
    if (ev.id === "pamela")
      later(() => stage.actors.get("pamela")?.rig.trick?.("bark", 0.9));
  }
  function startle(ev: Extract<FxEvent, { type: "mischief/startle" }>) {
    for (let i = 0; i < 7; i++)
      fx.dust?.(ev.x + Math.cos(i) * 0.6, ev.z + Math.sin(i) * 0.6, 0x86b45a);
    for (const k of ["skunk", "kit1", "kit2", "seal"]) {
      const a = stage.actors.get(k);
      if (a) {
        a.state = "out";
        a.flee = k === "seal" ? ENTRY.seal.to : ENTRY.skunks.to;
      }
    }
  }
  return function fxEvent(ev: FxEvent) {
    if (ev.type === "mischief/look") look(ev);
    if (ev.type === "mischief/startle") startle(ev);
    if (ev.type === "mischief/whistle") herd.start();
    if (ev.type === "event" && ev.id === "kelp") courier.start();
  };
}
