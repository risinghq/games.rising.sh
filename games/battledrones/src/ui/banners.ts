import { onAnnounce, type Announcement } from "../core/announce";
import type { HudLayout } from "./layout";

export interface Banners {
  /** A banner is up or waiting. */
  busy(): boolean;
  /** A banner whose key starts with `prefix` is up or waiting. */
  has(prefix: string): boolean;
  destroy(): void;
}

/**
 * Big centre-top callouts for announce(): one at a time, the more important
 * line pre-empts, others wait in a short queue.
 */
export function createBanners(
  bannerEl: HTMLElement,
  layout: Pick<HudLayout, "refresh">,
  centerCamera: (x: number, y: number) => void,
): Banners {
  let current: Announcement | null = null;
  let timer = 0;
  const queue: Announcement[] = [];
  const prio = (a: Announcement) => a.priority ?? 2;
  function show(a: Announcement): void {
    current = a;
    bannerEl.className = `banner ${a.tone ?? "info"}`;
    bannerEl.innerHTML = `<b></b>${a.sub ? "<span></span>" : ""}`;
    bannerEl.querySelector("b")!.textContent = a.text;
    if (a.sub) bannerEl.querySelector("span")!.textContent = a.sub;
    bannerEl.hidden = false;
    layout.refresh(true); // centre it under the band at its real width
    // restart the entrance animation
    void bannerEl.offsetWidth;
    bannerEl.classList.add("in");
    layout.refresh(true); // (landscape: the ticker steps under it)
    window.clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        bannerEl.classList.remove("in");
        bannerEl.classList.add("out");
        timer = window.setTimeout(() => {
          bannerEl.hidden = true;
          current = null;
          const next = queue.shift();
          if (next) show(next);
          else layout.refresh(true);
        }, 260);
      },
      prio(a) <= 1 ? 3000 : 2200,
    );
  }
  bannerEl.addEventListener("click", () => {
    if (current?.x !== undefined && current.y !== undefined)
      centerCamera(current.x, current.y);
  });
  const offAnnounce = onAnnounce((a) => {
    if (current?.key === a.key || queue.some((q) => q.key === a.key)) return; // no stutter
    if (!current) return show(a);
    if (prio(a) < prio(current)) return show(a);
    queue.push(a);
    queue.sort((p, q) => prio(p) - prio(q));
    if (queue.length > 3) queue.pop();
  });
  return {
    busy: () => current !== null || queue.length > 0,
    has: (prefix) =>
      !!current?.key.startsWith(prefix) ||
      queue.some((a) => a.key.startsWith(prefix)),
    destroy() {
      offAnnounce();
      window.clearTimeout(timer);
    },
  };
}
