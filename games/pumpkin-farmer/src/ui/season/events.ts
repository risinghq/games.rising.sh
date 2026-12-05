// Out-events: sound, haptics, the receipt and the review ticker.
import { registerEvent } from "../registry.js";
import { LINES } from "../../sim/story.js";
import { haulRow } from "../../sim/season.js";
import type { Api } from "../types.js";
import { unlocked, stars } from "./ctx.js";
import { sfx } from "./sound.js";
import { receipt } from "./ringup.js";
import { closeAsk } from "./ask.js";
import { frameHaul, haulLanded } from "./stations.js";

let lastReview = 0,
  lastHonk = 0;
registerEvent("season/served", (ev, api: Api) => {
  if (ev.by === "you") {
    api.sound("ching", { pitch: 1 + 0.1 * Math.max(0, ev.rush - 1) });
    sfx(api, "drawer");
    api.haptic(10 + ev.rush * 4);
    receipt(api, ev);
  } else api.sound("plink", { pitch: ev.by === "dez" ? 1.25 : 0.95 });
});
registerEvent("season/bubble", (ev, api: Api) => {
  const s = api.s();
  if (ev.kind === "want" && s && unlocked(s, "wants")) api.sound("pop");
});
registerEvent("season/walkoff", (_ev, api: Api) => api.sound("thunk"));
registerEvent("season/howl", (ev, api: Api) =>
  sfx(api, "howl", ev.level === 2 ? 1.12 : 1),
);
registerEvent("season/car", (ev, api: Api) => {
  if (ev.kind === "uturn" && performance.now() - lastHonk > 2500) {
    lastHonk = performance.now();
    sfx(api, "honk");
  }
});
registerEvent("season/review", (ev, api: Api) => {
  // one review in the ticker every few seconds (a 1-star one sooner): the rest live in the Stand sheet
  if (performance.now() - lastReview < (ev.stars === 1 ? 3000 : 7000)) return;
  lastReview = performance.now();
  api.toast(
    `${stars(ev.stars)} ${ev.text}`,
    ev.stars >= 4
      ? "season-review-toast good"
      : ev.stars <= 2
        ? "season-review-toast bad"
        : "season-review-toast",
    "star",
  );
});
registerEvent("season/joey", (ev, api: Api) => {
  if (ev.state === "found") {
    api.sound("done");
    api.haptic(30);
  }
  if (ev.state === "bark") api.sound("bark");
});
registerEvent("season/goat", (ev, api: Api) => {
  if (ev.state === "in") api.toast(LINES.events.goat, "event", "sparkle");
  if (ev.state === "dodge") api.sound("pop");
});
registerEvent("season/runaway", (ev, api: Api) => {
  if (ev.state === "saved") {
    api.sound("ching", { pitch: 1.4 });
  }
  if (ev.state === "splash") api.sound("plink", { pitch: 0.6 });
});
registerEvent("season/puff", (_ev, api: Api) =>
  api.sound("squish", { pitch: 0.7 }),
);
registerEvent("season/lever", (ev, api: Api) => {
  if (ev.id === "hal") sfx(api, "howl", 1.05);
});
registerEvent("season/load", (_ev, api: Api) => {
  api.sound("thunk");
  const s = api.s();
  frameHaul(api, s ? haulRow(s) : null);
});
registerEvent("patch/restock", (ev) => {
  if (ev.by === "farmer") haulLanded();
});
registerEvent("season/answer", (ev, api: Api) => {
  if (ev.ok) {
    api.sound("done");
    api.haptic(20);
  } else if (ev.ok === false) api.sound("thunk");
});
registerEvent("season/task", (ev, api: Api) => {
  if (ev.k === "go") api.haptic(6);
});
registerEvent("cardDone", () => closeAsk());
