import { UI } from "../../registry/ui.js";
import type { EditorArea } from "../../areas/types.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import {
  AREA_EXAMPLE,
  areaTemplate,
} from "../../areas/runtime/area-templates.js";
import type { EditorOpts } from "../types-state.js";
import { EDIT } from "../types-state.js";
import { edFly } from "../camera-pick.js";
import { edHist } from "../history.js";
import { edRefreshAll } from "../view-slot.js";
import { edFlushText } from "../text.js";

export function edSetArea(
  a: EditorArea | null | undefined,
  o: EditorOpts = {},
) {
  edFlushText();
  EDIT.area = a ?? null;
  EDIT.sel = -1;
  EDIT.hover = null;
  if (a) {
    edHist(a);
    AREAS.cur = a.id;
    if (o.fly !== false && a.hdr)
      edFly(a.hdr.x, a.hdr.z, Math.max(30, a.hdr.r * 1.6));
  }
  edRefreshAll();
}

// the area a new thing at x, z goes in: the current one if it's inside it, else the one it's inside,
// else the current one stretched to reach — or, if that's too far, a new place right there
export function edAreaAt(x: number, z: number) {
  let a = EDIT.area;
  const inside = (ar: EditorArea | null | undefined) =>
    ar && ar.hdr && Math.hypot(x - ar.hdr.x, z - ar.hdr.z) < ar.hdr.r;
  if (!inside(a)) {
    const other = AREAS.at(x, z);
    if (other) {
      edSetArea(other, { fly: false });
      a = other;
    } else if (a && a.hdr && Math.hypot(x - a.hdr.x, z - a.hdr.z) > 112)
      a = null;
  }
  return a || edNewArea(null, { x, z, quiet: true });
}

export function edNewArea(
  kind?: string | null,
  at?: { x?: number; z?: number; quiet?: boolean },
) {
  const x = Math.round(at?.x ?? EDIT.cam.tx),
    z = Math.round(at?.z ?? EDIT.cam.tz);
  let n = 1;
  while (
    AREAS.list.some(
      (a) => a.hdr && a.hdr.name === (n === 1 ? "New place" : "New place " + n),
    )
  )
    n++;
  const name = n === 1 ? "New place" : "New place " + n;
  const a = AREAS.add(
    kind === "example" ? AREA_EXAMPLE(x, z) : areaTemplate(name, x, z),
  );
  edSetArea(a, { fly: !at?.quiet });
  UI.toast(
    "A new place",
    kind === "example"
      ? "An example hamlet, to take apart."
      : at?.quiet
        ? `Everything you put here belongs to “${a.hdr!.name}”. Click empty ground to name it.`
        : `“${a.hdr!.name}” — pick things on the left and click to place them.`,
    "info",
    4,
  );
  return a;
}
