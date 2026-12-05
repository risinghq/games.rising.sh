// The camera director: a glide toward a notable event, and the return to where the player had the camera.
import { T } from "../../sim/tuning.js";
import { lastTouch, type App } from "./state.js";
import type { Screens } from "./screens.js";
import type { Parts } from "./state.js";

/** Toward, not onto: most of the way, so an event out on the water or at the tile's edge comes into view with the farm. */
export function directTo(app: App, x: number, z: number) {
  const t = app.R.cam?.target,
    k = T.ui.glide.toward;
  const back = t ? { x: t.x, z: t.z, zoom: app.R.cam?.zoom } : null;
  app.api.glide(t ? t.x + (x - t.x) * k : x, t ? t.z + (z - t.z) * k : z);
  if (back && !app.settings.reduceMotion)
    app.director = { back, t: performance.now(), glides: app.glides };
}

/** The glide was a look, not a move: after a beat the camera goes back to where the player had it, unless they touched the
 *  screen, opened a sheet, or something else (an intro) took the camera meanwhile. */
export function directorReturn(
  app: App,
  ui: Parts,
  screens: Screens,
  now: number,
) {
  const d = app.director;
  if (!d || now - d.t < T.ui.glide.back * 1000) return;
  app.director = null;
  if (
    lastTouch(app) > d.t ||
    app.glides !== d.glides ||
    ui.sheets.id ||
    screens.current ||
    app.R.cam?.view !== "overhead"
  )
    return;
  app.api.glide(d.back.x, d.back.z, d.back.zoom, 900);
}
