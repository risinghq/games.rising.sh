import type { UnitKind } from "../../../sim/types";
import { unitDef, unitScale } from "../../three/models";

const hulls = new Map<UnitKind, [number, number]>();

/** A vehicle's hull half-length and half-width on the ground (tiles, its model's bounds), plus a robot's girth. */
export function hullHalf(kind: UnitKind): [number, number] {
  let h = hulls.get(kind);
  if (!h) {
    const b = unitDef(kind, "blue").hull.boundingBox!;
    const s = unitScale(kind);
    h = [
      Math.max(-b.min.z, b.max.z) * s + 0.06,
      Math.max(-b.min.x, b.max.x) * s + 0.07,
    ];
    hulls.set(kind, h);
  }
  return h;
}
