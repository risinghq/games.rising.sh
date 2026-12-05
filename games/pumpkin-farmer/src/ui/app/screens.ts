// Full-screen flows (registerScreen): at most one is open, and it owns the `.screen` node.
import { REG } from "../registry.js";
import { el, need } from "../dom.js";
import { guard } from "./guard.js";
import type { State } from "../../sim/types.js";
import type { Api, ScreenDef } from "../types.js";
import type { AppState } from "./state.js";

interface OpenScreen {
  id: string;
  def: ScreenDef;
  node: HTMLElement;
}

export function createScreens(app: AppState, api: Api) {
  let open: OpenScreen | null = null;
  function openScreen(id: string) {
    const def = REG.screens.get(id);
    if (!def) return false;
    closeScreen();
    const node = el("div.screen", { data: { screen: id } });
    need("#screens").append(node);
    open = { id, def, node };
    guard(`screen ${id}`, () => def.build(node, app.game?.s, api));
    document.body.classList.add("screen-open");
    return true;
  }
  function closeScreen() {
    if (!open) return;
    open.def.onClose?.(api);
    open.node.remove();
    open = null;
    document.body.classList.remove("screen-open");
  }
  // screens with auto(s) open themselves when their moment comes (the weigh-off, Halloween, the winter flow), also
  // after a load or a ?jump, and close when it passes; a screen opened by hand stays until it is closed
  function autoScreens(s: State) {
    let want = null;
    for (const [id, def] of REG.screens)
      if (def.auto?.(s)) {
        want = id;
        break;
      }
    if (want && open?.id !== want) openScreen(want);
    else if (!want && open?.def.auto) closeScreen();
  }
  return {
    open: openScreen,
    close: closeScreen,
    auto: autoScreens,
    get current() {
      return open;
    },
  };
}
export type Screens = ReturnType<typeof createScreens>;
