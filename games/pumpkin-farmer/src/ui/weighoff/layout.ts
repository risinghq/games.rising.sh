// Where the 3D subject sits while the overlay is up: above the panel on phones, left of it on desktop. The inset goes to
// the camera only when it changes.
import { $ } from "../dom.js";
import { UI } from "./ctx.js";
import { boardHidden } from "./board.js";

let lastInset = "";

export function forgetInset() {
  lastInset = "";
}

export function layout() {
  const tray = $("#tray")?.getBoundingClientRect();
  if (!tray || !UI.node) return;
  UI.node.style.setProperty(
    "--wo-bottom",
    `${Math.max(80, innerHeight - tray.top + 8)}px`,
  );
  const p = UI.panel.hidden ? null : UI.panel.getBoundingClientRect(),
    desk = innerWidth >= 900;
  const bottom =
    p && !desk ? innerHeight - p.top + 6 : innerHeight - tray.top + 6;
  const top =
    (boardHidden() ? 52 : 96) +
    (document.body.classList.contains("wo-results") ? 56 : 0);
  const right = p && desk ? innerWidth - p.left + 8 : 0;
  const sig = `${Math.round(bottom)}|${top}|${Math.round(right)}|${innerWidth}`;
  if (sig !== lastInset) {
    lastInset = sig;
    UI.api?.R?.cam?.setInset?.(bottom, top, right);
  }
  document.body.style.setProperty(
    "--wo-toasts",
    `${Math.round(desk ? innerHeight - tray.top + 10 : bottom + 6)}px`,
  );
}
