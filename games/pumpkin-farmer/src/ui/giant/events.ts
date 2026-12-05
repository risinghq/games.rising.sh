// The Giant's reactions to the sim's events: toasts, sparkles, sounds, floaters and haptics.
import { el, fmt } from "../dom.js";
import { registerEvent } from "../registry.js";
import { T } from "../../sim/tuning.js";
import { LINES, line } from "../../sim/story.js";
import { dowName } from "../../sim/calendar.js";
import { plantOf, estText } from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { fill } from "../../sim/util.js";
import { countUp, knockWord } from "../crawl.js";
import type { UiEventType, EventHandler } from "../types.js";
import { UI, GX, GZ, nameOf } from "./state.js";
import { sfx, at, float } from "./fx.js";

const on = <K extends UiEventType>(type: K, fn: EventHandler<K>) =>
  registerEvent(type, fn);

on("giant/start", (_ev, api) => {
  api.sound("plink");
  api.haptic(15);
  api.toast(CL.tin.toast, "good", "giant");
  api.R?.fx?.({ type: "sparkle", ...at(0.6) });
});
// ([D] year 1's germination is the SHE'S UP banner now: ui/firsts.js)
// [C] Moving Day: the pick, the move (rooted tomorrow, or sulking under the hoop house), Gran fussing, and the morning she roots
on("giant/moving", (ev, api) => {
  if (ev.text) api.toast(ev.text, "good", "calendar");
});
on("giant/transplant", (ev, api) => {
  if (ev.plot !== 1) return;
  const s = api.s(),
    when = dowName(ev.rootedDay, true);
  if (!s) return;
  api.toast(
    fill(ev.sulk ? CL.moving.outSulk : CL.moving.out, {
      day: ev.rootedDay === s.clock.day + 1 ? "tomorrow" : when,
    }),
    ev.sulk ? "warn" : "good",
    "patch",
  );
  api.R?.fx?.({ type: "dust", x: GX, z: GZ, n: 8 });
});
on("giant/sulk", (ev, api) => {
  if (ev.text) api.toast(ev.text, "", "patch");
});
on("giant/rooted", (ev, api) => {
  float(api, CL.moving.leaf, "good", 1.6);
  api.R?.fx?.({ type: "sparkle", ...at(0.6), n: 8 });
  if (ev.sulked) api.toast(CL.moving.rooted, "good", "patch");
  api.sound("plink", { pitch: 1.3 });
});
on("giant/flower", (_ev, api) => api.R?.fx?.({ type: "sparkle", ...at(0.6) }));
on("giant/set", (_ev, api) => {
  api.R?.fx?.({ type: "sparkle", ...at(0.8), n: 12 });
  api.haptic(20);
});
on("giant/cull", (_ev, api) => {
  api.R?.fx?.({ type: "pop", ...at(0.5), color: 0x7d9550, n: 10 });
  api.sound("pop");
});
on("giant/measure", (_ev, api) => sfx(api, "tape"));
on("giant/measured", (ev, api) => {
  const txt = !ev.days
    ? estText(ev.est)
    : ev.delta >= 0
      ? `+${fmt.int(ev.delta)} lb${ev.days > 1 ? ` in ${ev.days} days` : " since yesterday"}`
      : `−${fmt.int(-ev.delta)} lb? The tape is fickle.`;
  // [C] your own tape counts the inches up, then the pounds and the pace (ui/crawl.js); the Crawl's plays in its card
  if (ev.by === "you") countUp(api, ev, txt);
  if (ev.by === "crawl" || ev.by === "you") {
    if (ev.record) api.R?.fx?.({ type: "sparkle", ...at(2), n: 10 });
    return;
  }
  setTimeout(() => {
    float(api, txt, ev.record ? "good big" : "good", 3.4);
    api.sound("ching", { pitch: ev.record ? 1.25 : 1 });
    if (ev.record) api.R?.fx?.({ type: "sparkle", ...at(2), n: 10 });
  }, 900);
  api.haptic(10);
});
// the knock is always written over her too (sound may be off, and captions are off by default): the word is the pitch
on("giant/knock", (ev, api) => {
  sfx(api, "knock", ev.pitch);
  api.R?.fx?.({ type: "squash", id: "giant", amount: 0.06 });
  api.haptic(14);
  const word = knockWord(ev.pitch);
  UI.knock = word.toLowerCase();
  float(api, word, ev.pitch < 0.95 ? "big" : "", 2.6);
});
on("giant/creak", (ev, api) => {
  const s = api.s();
  if (!s) return;
  const p = plantOf(s, ev.plot);
  api.notable(
    ev.soft
      ? line(s, LINES.giant.softSpot, { name: nameOf(p) })
      : `${nameOf(p)} is creaking!`,
    { urgent: true, ic: "alert", cls: "warn" },
  );
  api.haptic(30);
});
on("giant/heal", (_ev, api) => api.sound("done"));
on("giant/split", (ev, api) => {
  const s = api.s();
  if (!s) return;
  const p = plantOf(s, ev.plot);
  api.notable(
    ev.kind === "blowout"
      ? `${nameOf(p).toUpperCase()} BLEW OUT. The one that got away.`
      : `A crack in ${nameOf(p)}! She keeps growing, slower.`,
    { urgent: true, ic: "alert", cls: "bad" },
  );
  api.sound("thunk");
  api.haptic(80);
  api.R?.fx?.({
    type: "pop",
    ...at(1.2),
    color: 0xe39a52,
    n: ev.kind === "blowout" ? 22 : 8,
  });
});
on("giant/soak", (_ev, api) => {
  api.sound("squish");
  api.R?.fx?.({ type: "ripple", x: GX, z: GZ, color: 0x8cbdb6 });
  api.R?.fx?.({ type: "squash", id: "giant", amount: 0.08 });
});
on("giant/scald", (_ev, api) => api.sound("thunk"));
on("giant/talk", (ev, api) => {
  float(api, `“${ev.text}”`, "", 3.2);
  api.sound("babble", { pitch: 1.1 });
});
on("giant/thanks", (_ev, api) => {
  const n = el("div.giant-thanks", { text: "...thanks" });
  document.body.append(n);
  sfx(api, "thanks");
  setTimeout(() => n.remove(), T.events.cat.thanks.seconds * 1000);
});
on("giant/rotate", (ev, api) => {
  api.R?.fx?.({ type: "squash", id: "giant", amount: 0.15 });
  api.sound(ev.crack ? "thunk" : "pop");
});
on("giant/crier", (ev, api) => api.sound(ev.told ? "ching" : "tick"));
// (at Halloween the trick-or-treat card shows the lot itself: no pill over it)
on("genetics/lot", (ev, api) => {
  if (ev.n && api.s()?.clock.phase !== "halloween")
    api.toast(
      `${ev.n} seeds of '${ev.name}' saved for next year.`,
      "good",
      "pumpkin",
    );
});
on("event", (ev, api) => {
  if (ev.id === "kelp") api.sound("plink");
});
on("giant/setting", (ev, api) => {
  if (ev.key === "shade")
    api.R?.fx?.({ type: "squash", id: "giant", amount: 0.05 });
  if (ev.key === "regime")
    api.R?.fx?.({
      type: "ripple",
      x: GX,
      z: GZ,
      color:
        ev.value === "heavy"
          ? 0x5f8fa3
          : ev.value === "light"
            ? 0xd9c49a
            : 0x8cbdb6,
    });
  if (ev.key === "feed" && ev.value !== "none")
    api.R?.fx?.({
      type: "pop",
      x: GX + 2,
      y: 0.4,
      z: GZ + 1.3,
      color: ev.value === "kelp" ? 0x5d6b3a : 0x5d7fa0,
      n: 6,
    });
  if (ev.key === "radio" && ev.value)
    api.R?.fx?.({ type: "float", text: "♪", x: GX - 2, y: 1, z: GZ + 1.6 });
});
