// The patch slice's UI [slice: patch] (design §4, §12): the Patch / Barn / Hives stations, the Row sheet with the
// ripeness forecast bar (the key UI: weekends sized by their crowds, the weigh-off pin, one bar per row, the ghost bar
// with whiskers for the variety and date being chosen), the Barn and Hives sheets, the "Water" FAB with its moisture
// ring, honey / swarm / shiny / volunteer pins, the shiny card, and the out-event juice (sounds, haptics, floaters,
// glides). The squash bugs' pins and the Row sheet's bug panel are the bug hunt's (track E, ui/hands-bugs.js).
//
// Seam for the season slice: on weekend days your farmer must walk to a row to cut or restock it (design §7). Set
// rowHooks.weekend = (api, row, what) => {...} ('cut' | 'restock') and the Row and Barn sheets route those taps through
// it; without it they dispatch patch/cut and patch/restock directly.
//
// Each module registers its sheet, station, pin, event or card as an import side effect.
import "./patch.css";
import "./stations.js";
import "./fab.js";
import "./pins.js";
import "./events.js";
import "./shiny-card.js";
import "./barn.js";
import "./hives.js";
import "./row/index.js";

export { rowHooks } from "./acts.js";
export { registerRowPanel } from "./row/status.js";
