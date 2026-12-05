// The winter screen: renders the page for the current stage.
import { $, el } from "../dom.js";
import { registerScreen } from "../registry.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { UI } from "./ctx.js";
import { hubPage } from "./hub.js";
import { crierPage, ledgerPage, scrapbookPage } from "./pages.js";

const PAGES: Record<
  string,
  (s: State, api: Api, rerender: () => void) => (HTMLElement | null)[]
> = {
  ledger: ledgerPage,
  crier: crierPage,
  scrapbook: scrapbookPage,
  hub: hubPage,
};
registerScreen("winter", {
  auto: (s: State) => s.clock.phase === "winter",
  build(node, s: State, api: Api) {
    UI.api = api;
    node.classList.add("wi", "wi-day");
    document.body.classList.add("wi-on");
    UI.page = el("div.wi-page");
    node.append(UI.page);
    UI.wStage = null;
    UI.tab = "seeds";
    this.update?.(node, s, api);
  },
  update(node, s: State, api: Api) {
    const st = s.winter.stage;
    if (st !== UI.wStage) {
      UI.wStage = st;
      render(s, api);
      if (UI.page) UI.page.scrollTop = 0;
    }
    const tray = $("#tray")?.getBoundingClientRect();
    if (tray)
      node.style.setProperty(
        "--wi-bottom",
        `${Math.max(80, innerHeight - tray.top + 8)}px`,
      );
  },
  onClose() {
    document.body.classList.remove("wi-on");
    UI.wStage = null;
  },
});
function render(s: State, api: Api) {
  if (!UI.page) return;
  const top = UI.page.scrollTop;
  UI.page.innerHTML = "";
  UI.page.className = `wi-page wi-${s.winter.stage}`;
  UI.page.append(
    ...(
      own(PAGES, s.winter.stage ?? "")?.(s, api, () => {
        const s2 = api.s();
        if (s2) render(s2, api);
      }) || []
    )
      .flat()
      .flatMap((x) => (x ? [x] : [])),
  );
  UI.page.scrollTop = top;
}
