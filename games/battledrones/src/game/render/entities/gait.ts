import { CRAWLER_LEGS } from "../../three/model-kit";
import type { UnitView } from "./views";

/** The Flak Crawler's stride (models.ts CRAWLER_LEGS): ground covered per full step cycle (tiles), swing about the hip (rad), foot lift (model units). */
const LEG_CYCLE = 0.6;
const LEG_SWING = 0.32;
const LEG_LIFT = 0.07;

/**
 * The Flak Crawler's legs (models.ts CRAWLER_LEGS): an alternating tripod
 * gait whose phase follows the ground covered (and turning on the spot), so
 * the feet keep pace with the body; the legs ease back to stand when it stops.
 */
export function walkCrawler(
  v: UnitView,
  moved: number,
  turned: number,
  dtMs: number,
): void {
  const g = (v.gait ??= { phase: v.phase, amp: 0 });
  const sec = dtMs / 1000;
  const step = moved + Math.abs(turned) * 0.15;
  g.amp +=
    ((sec > 0 && step / sec > 0.15 ? 1 : 0) - g.amp) * (1 - Math.exp(-sec * 8));
  g.phase += (step / LEG_CYCLE) * Math.PI * 2;
  for (const leg of CRAWLER_LEGS) {
    const p = v.m.parts[leg.name]!;
    const ph = g.phase + leg.tripod * Math.PI;
    // each foot swings forward and back about its hip, lifting on the way forward
    p.rotation.y = leg.side * Math.sin(ph) * LEG_SWING * g.amp;
    p.position.y =
      v.m.def.parts![leg.name]!.at[1] +
      Math.max(0, Math.cos(ph)) * LEG_LIFT * g.amp;
  }
}
