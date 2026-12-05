// Standalone 3D models page (models.html): every unit's card (unit-info.ts)
// beside its in-game model, which you can turn and zoom and play through its
// animations: the same models (three/models.ts) and rigs (three/infantry.ts,
// three/goliath.ts) the battlefield draws, posed the way render/entities/
// and render/goliath.ts pose them.
//
// One WebGL renderer draws every viewer in sight, one after another, each
// copied into its own 2D canvas: a page of sixteen WebGL contexts would hit
import {
  BUILDING_GROUPS,
  GROUPS,
  card,
  siteCard,
  siteName,
  type SiteKind,
} from "../unit-info";
import { UNITS } from "../sim/balance";
import type { UnitKind } from "../sim/types";
import { renderer } from "./stage";
import { Viewer } from "./viewer";

/** The page's two tabs: units and buildings, each its nav, groups and rows of card and viewer. */
const TABS = {
  units: {
    groups: GROUPS,
    name: (k: string) => UNITS[k as UnitKind].name,
    card: (k: string) => card(k as UnitKind, { portrait: false, id: false }),
  },
  buildings: {
    groups: BUILDING_GROUPS,
    name: (k: string) => siteName(k as SiteKind),
    card: (k: string) => siteCard(k as SiteKind, { id: false }),
  },
};
type Tab = keyof typeof TABS;

for (const [tab, t] of Object.entries(TABS) as [Tab, (typeof TABS)[Tab]][]) {
  const kinds = t.groups.flatMap((g) => g.kinds as string[]);
  document.querySelector(`#tab-${tab} nav`)!.innerHTML = kinds
    .map(
      (k) =>
        `<a href="#${k}"><img src="./assets/icons/${k}.webp" alt="" />${t.name(k)}</a>`,
    )
    .join("");
  document.querySelector(`#tab-${tab} .rows`)!.innerHTML = t.groups
    .map(
      (g) =>
        `<h2 class="group">${g.title}</h2>` +
        (g.kinds as string[])
          .map(
            (k) => `<section class="row" id="${k}">
              ${t.card(k)}
              <div class="viewer" data-kind="${k}">
                ${renderer ? `<canvas aria-label="${t.name(k)} 3D model"></canvas><div class="hint">Drag to turn · pinch or ⌃-scroll to zoom</div>` : `<p class="nogl">This browser can't show 3D models (WebGL is off or unavailable).</p>`}
                <div class="controls"></div>
              </div>
            </section>`,
          )
          .join(""),
    )
    .join("");
}

/** Show a tab: the one the link's anchor is on (#buildings, #turret…), scrolled to it. */
function showTab(hash: string): void {
  const id = hash.replace(/^#/, "");
  const target = id ? document.getElementById(id) : null;
  const tab: Tab =
    id === "buildings" || target?.closest("#tab-buildings")
      ? "buildings"
      : "units";
  for (const t of Object.keys(TABS) as Tab[]) {
    (document.getElementById(`tab-${t}`) as HTMLElement).hidden = t !== tab;
    document
      .querySelector(`[data-tab="${t}"]`)!
      .setAttribute("aria-selected", String(t === tab));
  }
  if (target?.classList.contains("row")) target.scrollIntoView();
}
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))
  b.addEventListener("click", () => {
    history.replaceState(null, "", `#${b.dataset.tab}`);
    showTab(`#${b.dataset.tab}`);
  });
addEventListener("hashchange", () => showTab(location.hash));
showTab(location.hash);

if (renderer) {
  const r = renderer;
  const viewers = new Map<Element, Viewer>();
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = viewers.get(e.target);
        if (v) v.visible = e.isIntersecting;
      }
    },
    { rootMargin: "100px" },
  );
  for (const el of document.querySelectorAll<HTMLElement>(".viewer")) {
    const v = new Viewer(
      el.dataset.kind as UnitKind | SiteKind,
      el.querySelector("canvas")!,
      el.querySelector(".controls")!,
    );
    viewers.set(el, v);
    seen.observe(el);
    el.querySelector(".controls")!.addEventListener("click", (e) => {
      const act = (e.target as HTMLElement).closest("button")?.dataset.act;
      if (act) v.click(act);
    });
    // a plain scroll wheel scrolls the page past the model; ⌃/⌘-scroll (and a trackpad pinch) zooms
    el.addEventListener(
      "wheel",
      (e) => !e.ctrlKey && !e.metaKey && e.stopPropagation(),
      { capture: true },
    );
  }
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const v of viewers.values()) if (v.visible) v.draw(r, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
