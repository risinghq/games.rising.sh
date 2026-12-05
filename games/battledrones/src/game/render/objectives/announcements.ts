import { OBJECTIVES } from "../../../sim/balance";
import { CRATE_NAMES, uplinkPay } from "../../../sim/objectives";
import type { Crate, FxEvent, Uplink } from "../../../sim/types";
import { isMulti } from "../../../sim/sides";
import { announce } from "../../../core/announce";
import { sfx } from "../../../core/audio";
import { SIDE_NAME } from "../../../core/side-style";
import type { ObjectiveEnv } from "./env";

/** The banner, sound and ping for an Uplink changing hands, from the local player's side. */
export function announceFlip(
  env: ObjectiveEnv,
  ev: Extract<FxEvent, { type: "uplinkFlip" }>,
  l: Uplink | undefined,
): void {
  const { x, y } = ev;
  const { opts } = env;
  const me = opts.player;
  if (opts.spectator) {
    if (!ev.owner) return;
    env.sound("capture", x, y, 0.8);
    announce({
      key: "uplink-spectate",
      text: `${SIDE_NAME[ev.owner]} takes an Uplink`,
      sub: "Scrap, vision and command charge while they hold it",
      tone: "info",
      priority: 3,
      x,
      y,
    });
    return;
  }
  if (ev.owner === me) {
    env.sound("capture", x, y, 1, 0.55);
    announce({
      key: "uplink-captured",
      text: "Uplink captured",
      sub: l?.infantryOnly
        ? `+${uplinkPay(l)} scrap/s while your troops hold it · vision · ⚡`
        : `+${l ? uplinkPay(l) : OBJECTIVES.uplink.income} scrap/s · vision · ⚡ charge`,
      tone: "good",
      priority: 2,
      x,
      y,
    });
  } else if (ev.prev === me) {
    env.sound("uplinkLost", x, y, 1, 0.55);
    opts.ping(x, y);
    announce({
      key: "uplink-lost",
      text: "Uplink lost",
      sub: l?.infantryOnly
        ? "Fly troops back in by Condor to retake it"
        : "Get units back on it before they take it",
      tone: "bad",
      priority: 1,
      x,
      y,
    });
  } else if (ev.owner) {
    env.sound("uplinkLost", x, y, 0.6, 0.2);
    opts.ping(x, y);
    // (a free-for-all names who: "the enemy" could be any of three)
    opts.notify(
      isMulti(env.world)
        ? `📡 ${SIDE_NAME[ev.owner]} took an Uplink`
        : "📡 The enemy took an Uplink",
      "bad",
    );
  }
}

/** One banner per drop, pointing at the crate on our side. */
export function announceDrop(
  env: ObjectiveEnv,
  ev: Extract<FxEvent, { type: "crateIncoming" }>,
  first: Crate,
): void {
  const home = env.home();
  const pair = env.world.objectives.crates.filter((k) => k.drop === ev.drop);
  pair.sort(
    (a, b) =>
      Math.hypot(a.x - home.x, a.y - home.y) -
      Math.hypot(b.x - home.x, b.y - home.y),
  );
  const at = pair[0] ?? first;
  sfx.play("drop", 0.75);
  announce({
    key: "supply-drop",
    text: ev.reward === "unit" ? "Rare supply drop!" : "Supply drop inbound",
    // the first drop spells out the rule; later ones just say what's in it
    sub:
      ev.drop === 0
        ? `${CRATE_NAMES[ev.reward]} · first unit to a crate takes it`
        : `${CRATE_NAMES[ev.reward]} · lands in ${Math.round(OBJECTIVES.drops.warning)} s`,
    tone: "epic",
    priority: 1,
    x: at.x,
    y: at.y,
  });
  env.opts.ping(at.x, at.y);
}
