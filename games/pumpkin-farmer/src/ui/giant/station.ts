// The Giant station, and tapping or long-pressing her in the world.
import {
  registerStation,
  registerTap,
  registerLongPress,
} from "../registry.js";
import { plants } from "../../sim/giant.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { growing } from "./state.js";
import { talkPicker } from "./talk.js";

export const openGiant = (api: Api, arg?: { tab?: string }) =>
  api.currentSheet() === "giant" ? null : api.openSheet("giant", arg);

registerStation({
  id: "giant",
  label: "Giant",
  icon: "giant",
  order: 10,
  key: "g",
  sheet: "giant",
  visible: (s: State) => !!s.unlocks.giant && growing(s),
  badge: (s) => (plants(s).some((p) => p.creaking) ? "!" : null),
  onTap: (api: Api) => openGiant(api),
});
registerTap("giant", (_hit, api: Api) => {
  if (growing(api.s())) {
    api.R?.fx?.({ type: "squash", id: "giant", amount: 0.12 });
    openGiant(api);
  }
});
registerLongPress("giant", (_hit, api: Api) => {
  const s = api.s();
  if (s && growing(s) && s.giant.stage !== "tin" && s.giant.stage !== "started")
    talkPicker(api);
});
