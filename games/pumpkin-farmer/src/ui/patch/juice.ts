import { rowZ } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";

export function plinks(api: Api, n = 3, base = 1) {
  for (let i = 0; i < n; i++)
    setTimeout(() => api.sound("plink", { pitch: base + i * 0.18 }), i * 70);
}

export function floater(
  api: Api,
  text: string,
  x: number,
  z: number,
  cls = "good",
  y = 1.4,
) {
  api.R?.fx?.({ type: "float", text, x, y, z, cls });
}

export function glideRow(api: Api, r: number, fit = 15) {
  const cam = api.R?.cam;
  if (cam?.zoomFor) api.glide(-1.5, rowZ(r), cam.zoomFor(fit));
}

/** Frames the open rows. */
export function glidePatch(api: Api, s: State) {
  const open = s.patch.rows.filter((row) => row.open).length,
    z = (rowZ(0) + rowZ(open - 1)) / 2,
    cam = api.R?.cam;
  if (cam?.zoomFor) api.glide(-1.2, z, cam.zoomFor(10 + open * 2.2));
}

/** Runs after the sheet has insetted the canvas, which takes two frames. */
export const afterInset = (fn: FrameRequestCallback) =>
  requestAnimationFrame(() => requestAnimationFrame(fn));
