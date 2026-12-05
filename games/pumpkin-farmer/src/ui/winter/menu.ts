// The menu's Scrapbook (every page, with photos).
import { el, icon } from "../dom.js";
import { registerSheet } from "../registry.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { scrapPage } from "./pages.js";

// ------------------------------------------------------------ the menu's Scrapbook (every page, with photos)
registerSheet("scrapbook", {
  title: () => "Scrapbook",
  eyebrow: (s: State) => s.meta.farmName,
  build(body, s: State, _arg, api: Api) {
    const pages = s.scrapbook || [];
    body.append(
      ...(pages.length
        ? pages
            .slice()
            .reverse()
            .map((p) => scrapPage(s, api, p, false))
        : [
            el("div.empty-note", {
              html: `${icon("scrapbook")}<span>Your first page is printed after the weigh-off: one photo, one headline, one year.</span>`,
            }),
          ]),
    );
  },
});
