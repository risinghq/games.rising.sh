// The Row sheet's bug panel without a registered one: the bug hunt (ui/hands-bugs.ts) fills the slot, so these three
// buttons are only the fallback. Taps within chainSeconds of each other chain a combo.
import { el } from "../dom.js";
import { rowZ } from "../../sim/layout.js";
import * as P from "../../sim/patch.js";
import type { Api } from "../types.js";
import { B } from "./shared.js";
import { floater } from "./juice.js";

const BUG_SVG =
  '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><ellipse cx="12" cy="13.5" rx="5.2" ry="6.6" fill="#3a2f28"/><path d="M12 7.2v13" stroke="#6b5a4a" stroke-width="1.2"/><circle cx="12" cy="6" r="2.6" fill="#2a221d"/><path d="M7 10.5L3.5 8.5M7 14H3M7.5 17.5l-3 2.5M17 10.5l3.5-2M17 14h4M16.5 17.5l3 2.5M10.8 4L9.5 2M13.2 4l1.3-2" stroke="#2a221d" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="10" cy="11.5" rx="1.2" ry="2" fill="#c8a24c" opacity=".55"/></svg>';

const squish = { combo: 0, last: 0 };

function squishTap(api: Api, r: number, btn: HTMLElement) {
  // a squished bug stays a tap target (and ignores the tap): disabling it let a quick second tap fall through to the
  // sheet behind, which iOS read as a double-tap zoom
  if (btn.classList.contains("squished")) return;
  const now = performance.now();
  squish.combo =
    now - squish.last <= B.chainSeconds * 1000 ? squish.combo + 1 : 1;
  squish.last = now;
  const res = api.dispatch({ type: "patch/squish", row: r, quiet: true });
  btn.classList.add("squished");
  btn.setAttribute("aria-disabled", "true");
  api.sound("squish", { pitch: 1 + 0.16 * (squish.combo - 1) });
  api.haptic(10 + squish.combo * 4);
  floater(
    api,
    squish.combo > 1 ? `Squish ×${squish.combo}!` : "Squish!",
    P.bugSpot(r),
    rowZ(r),
    squish.combo > 2 ? "good big" : "good",
    1.2,
  );
  if (res.ok && !res.left) {
    setTimeout(() => api.sound("done"), 120);
    setTimeout(
      () => floater(api, "Bugs gone!", P.bugSpot(r), rowZ(r), "good big", 1.6),
      450,
    );
  }
}

export function bugButtons(api: Api, r: number, onDone?: () => void) {
  const wrap = el("div.squish");
  for (let k = 0; k < B.buttons; k++) {
    wrap.append(
      el("button.bugbtn", {
        "aria-label": `Squish a bug (${k + 1} of ${B.buttons})`,
        html: BUG_SVG,
        style: { animationDelay: `${k * 60}ms` },
        onclick: (e) => {
          e.stopPropagation();
          const b = e.currentTarget;
          if (!(b instanceof HTMLElement)) return;
          squishTap(api, r, b);
          if ([...wrap.children].every((x) => x.classList.contains("squished")))
            onDone?.();
        },
      }),
    );
  }
  return wrap;
}
