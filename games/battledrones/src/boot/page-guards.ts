/**
 * Browser behaviour the game switches off for the whole page: the context menu,
 * double-tap zoom and pinch zoom, with a button to undo a zoom that happens anyway.
 */

/**
 * iOS Safari ignores user-scalable=no: pinch zooms the PAGE (scaling the
 * HUD with it) and offers no way back. Kill browser zoom at the source —
 * the game camera handles all zooming.
 */
function blockPageZoom(): void {
  for (const type of ["gesturestart", "gesturechange", "gestureend"])
    document.addEventListener(type, (e) => e.preventDefault(), {
      passive: false,
    });
  document.addEventListener(
    "touchmove",
    (e) => {
      // (only iOS has a pinch scale; elsewhere it's undefined, and an uncancelable
      // move — a scroll already under way — just logs an intervention)
      const scale = (e as TouchEvent & { scale?: number }).scale;
      if (e.cancelable && typeof scale === "number" && scale !== 1)
        e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener("dblclick", (e) => e.preventDefault(), {
    passive: false,
  });
}

/**
 * Safety net: if browser page-zoom happens anyway (iOS finds ways), show a
 * rescue button pinned inside the VISUAL viewport (fixed-position elements
 * live in the layout viewport and can be off-screen while zoomed).
 */
function mountZoomRescue(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const btn = document.createElement("button");
  btn.id = "unzoom";
  btn.textContent = "⤺ Zoom back out";
  btn.hidden = true;
  document.body.appendChild(btn);

  const place = () => {
    const zoomed = vv.scale > 1.05;
    btn.hidden = !zoomed;
    if (!zoomed) return;
    const s = 1 / vv.scale;
    btn.style.left = `${vv.offsetLeft}px`;
    btn.style.top = `${vv.offsetTop + vv.height - 56 * s}px`;
    btn.style.width = `${vv.width}px`;
    btn.style.height = `${56 * s}px`;
    btn.style.fontSize = `${17 * s}px`;
  };
  vv.addEventListener("resize", place);
  vv.addEventListener("scroll", place);
  place();

  btn.addEventListener("click", () => {
    // rewriting the viewport meta forces Safari to re-clamp scale to 1
    const meta = document.querySelector<HTMLMetaElement>("meta[name=viewport]");
    if (!meta) return;
    const content = meta.content;
    meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0";
    requestAnimationFrame(() => {
      meta.content = content;
      place();
    });
  });
}

export function guardPage(): void {
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  blockPageZoom();
  mountZoomRescue();
}
