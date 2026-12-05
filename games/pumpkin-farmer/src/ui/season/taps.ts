// World taps on the crowd and its troubles, and the foghorn that sets the coyotes howling.
import { REG, registerTap } from "../registry.js";
import { T } from "../../sim/tuning.js";
import type { Api } from "../types.js";
import { refusal } from "./ctx.js";
import { openAsk } from "./ask.js";

{
  const orig = REG.taps.get("toy"),
    taps: number[] = [];
  registerTap("toy", (hit, api: Api, e) => {
    orig?.(hit, api, e);
    if (hit.id !== "lighthouse") return;
    const now = performance.now();
    taps.push(now);
    while (
      taps.length &&
      now - (taps[0] ?? 0) > T.events.cat.skunk_startle.foghornSeconds * 1000
    )
      taps.shift();
    if (taps.length >= T.events.cat.skunk_startle.foghornTaps) {
      taps.length = 0;
      api.dispatch({ type: "season/foghorn", quiet: true });
    }
  });
}

// ------------------------------------------------------------ world taps on the crowd and its troubles
registerTap("family", (hit, api: Api) =>
  openAsk(api, typeof hit.id === "number" ? hit.id : null),
);
registerTap("wagon", (hit, api: Api) => {
  if (
    api.dispatch({ type: "season/stray", id: String(hit.id), quiet: true }).ok
  ) {
    api.haptic(10);
    api.sound("pop");
  }
});
registerTap("goat", (_hit, api: Api) => chase(api, "goat"));
registerTap("joey", (_hit, api: Api) => chase(api, "lost_joey"));
registerTap("runaway", (_hit, api: Api) => catchRunaway(api));
export function chase(api: Api, id: string) {
  const r = api.dispatch({ type: "season/chase", id, quiet: true });
  if (r.ok) {
    api.haptic(12);
    api.sound("pop");
  } else api.toast(refusal(r), "");
}
export function catchRunaway(api: Api) {
  if (api.dispatch({ type: "events/tap", id: "runaway_pumpkin" }).ok) {
    api.sound("bark");
    api.haptic(16);
  }
}
