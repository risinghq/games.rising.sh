// ---- area registry: folk inside custom houses and wanderers --------------------------------------------------------------------
import { TAU, makeRng } from "@/core/shared.js";
import { pip } from "@/core/physics.js";
import type { Building } from "@/core/geometry/building_state.js";
import type {
  EditorArea,
  EditorNpcCharacter,
  EditorPoint,
} from "../../types.js";
import { hashStr } from "../../catalogue/ground.js";
import { clearWalk } from "../area-templates.js";

const AREA_FOLK_FLOOR_SLACK = 0.5,
  AREA_WANDER_ATTEMPTS = 30,
  AREA_WANDER_POINTS = 4,
  AREA_WANDER_MIN_FRACTION = 0.35,
  AREA_WANDER_FRACTION_SPREAD = 0.65;

// The custom house whose footprint and height contain this character, if any.
function houseHolding(
  char: EditorNpcCharacter,
  houses: Building[],
): Building | undefined {
  return houses.find(
    (house) =>
      house.zone &&
      house.s.y !== undefined &&
      pip(house.zone, char.x, char.z) &&
      char.y > house.s.y - AREA_FOLK_FLOOR_SLACK &&
      char.y < house.s.y + house.wallTop,
  );
}

// Up to a few walkable points around the character, drawn from a stream seeded by its id.
function pickWanderPoints(char: EditorNpcCharacter): EditorPoint[] {
  const stream = makeRng(hashStr(char.id + ":w")),
    points: EditorPoint[] = [];
  for (
    let attempt = 0;
    attempt < AREA_WANDER_ATTEMPTS && points.length < AREA_WANDER_POINTS;
    attempt++
  ) {
    const angle = stream() * TAU,
      distance =
        char.wander! *
        (AREA_WANDER_MIN_FRACTION + stream() * AREA_WANDER_FRACTION_SPREAD),
      x = char.x + Math.cos(angle) * distance,
      z = char.z + Math.sin(angle) * distance;
    if (clearWalk(char.x, char.z, x, z, char.y)) points.push([x, z]);
  }
  return points;
}

// A wanderer patrols out to each point and back to where it stands.
function startWanderPatrol(char: EditorNpcCharacter) {
  const points = pickWanderPoints(char);
  if (!points.length) return;
  char.wp = [];
  for (const point of points) char.wp.push([char.x, char.z], point);
  char.mode = "patrol";
}

export function settleAreaFolk(area: EditorArea) {
  const houses = area.handles.filter((h) => h.building).map((h) => h.building!);
  for (const handle of area.handles) {
    if (!handle.cap) continue;
    for (const char of handle.cap.chars as EditorNpcCharacter[]) {
      const house = houseHolding(char, houses);
      char.b = house ?? null;
      char.f = house ? house.floorOf(char.y) : 0;
      if (char.wander && !char.wp) startWanderPatrol(char);
    }
  }
}
