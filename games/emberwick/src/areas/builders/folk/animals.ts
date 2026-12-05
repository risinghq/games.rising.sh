// ---- folk: animals --------------------------------------------------------------------------------------------------------------
import { R, TAU, rnd } from "../../../core/shared.js";
import { terrainH } from "../../../core/terrain/height_cache.js";
import { ActorAnimal } from "../../../chars/types.js";
import { makeAnimal } from "../../../chars/animals.js";
import { EditorHandle, EditorProps, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop_specs.js";
import { akind } from "../../catalogue/kind.js";

const ANIMAL_WANDER_PHASE_MAX = 5,
  AREA_DUCK_ORBIT_RADIUS = [0.35, 1],
  AREA_DUCK_ORBIT_SPEED = [0.25, 0.4],
  BAT_ORBIT_RADIUS = [0.4, 1],
  BAT_ORBIT_SPEED = [0.8, 1.4];

// Scatters n animals of one kind over a disc of radius r around the object. Each one is placed
// in a fixed order of seeded draws: angle, distance, heading, then phase.
function areaAnimals(
  kind: string,
  h: EditorHandle,
  o: EditorResolved,
  n: number,
  r: number,
  fn: (animal: ActorAnimal, index: number) => void,
) {
  for (let i = 0; i < n; i++) {
    const a = makeAnimal(kind),
      ang = R() * TAU,
      d = Math.sqrt(R()) * r;
    a.x = o.x + Math.cos(ang) * d;
    a.z = o.z + Math.sin(ang) * d;
    a.y = terrainH(a.x, a.z);
    a.ry = rnd(0, TAU);
    a.t = rnd(0, ANIMAL_WANDER_PHASE_MAX);
    if (fn) fn(a, i);
    h.group!.add(a.root);
  }
}

// Ground animals stay in a square around the object.
function fenceToSquare(a: ActorAnimal, o: EditorResolved, r: number) {
  a.area = [o.x - r, o.z - r, o.x + r, o.z + r];
}

// A circle of random radius around the object, flown or swum in either direction.
function orbitAround(
  o: EditorResolved,
  r: number,
  [radiusMin, radiusMax]: number[],
  [speedMin, speedMax]: number[],
) {
  return {
    x: o.x,
    z: o.z,
    r: rnd(radiusMin, radiusMax) * r,
    sp: rnd(speedMin, speedMax) * (R() < 0.5 ? 1 : -1),
    a: rnd(0, TAU),
  };
}

function herdKind(
  name: string,
  animal: string,
  icon: string,
  desc: string,
  r: number,
  count: [number, number, number],
  radius: [number, number, number],
) {
  akind(name, {
    cat: "Folk & beasts",
    icon,
    desc,
    r,
    rot: false,
    props: {
      count: AP.int(...count),
      radius: AP.num(radius[0], radius[1], radius[2], 0.5),
    },
    pickR: (P: EditorProps) => P.radius!,
    build(h: EditorHandle, o: EditorResolved) {
      const radius = o.P.radius!;
      areaAnimals(animal, h, o, o.P.count!, radius, (a: ActorAnimal) =>
        fenceToSquare(a, o, radius),
      );
    },
  });
}

herdKind(
  "chickens",
  "chicken",
  "chicken",
  "A few hens scratching about.",
  1,
  [5, 1, 16],
  [3, 1, 12],
);
herdKind(
  "sheep",
  "sheep",
  "sheep",
  "A small flock.",
  2,
  [4, 1, 16],
  [6, 2, 20],
);

akind("ducks", {
  cat: "Folk & beasts",
  icon: "duck",
  desc: "Ducks paddling in circles. Put them on water.",
  r: 1.5,
  rot: false,
  props: { count: AP.int(3, 1, 10), radius: AP.num(3, 1, 12, 0.5) },
  pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) {
    const r = o.P.radius!;
    areaAnimals("duck", h, o, o.P.count!, r, (a: ActorAnimal) => {
      a.orbit = orbitAround(
        o,
        r,
        AREA_DUCK_ORBIT_RADIUS,
        AREA_DUCK_ORBIT_SPEED,
      );
    });
  },
});

akind("cat", {
  cat: "Folk & beasts",
  icon: "cat",
  desc: "A cat, asleep. There’s always a cat.",
  r: 0.3,
  lift: true,
  sticky: true,
  build(h: EditorHandle, o: EditorResolved) {
    const a = makeAnimal("cat");
    a.x = o.x;
    a.z = o.z;
    a.y = o.y;
    a.ry = o.ry;
    a.sleep = true;
    h.group!.add(a.root);
  },
});

akind("bats", {
  cat: "Folk & beasts",
  icon: "bat",
  desc: "Bats circling overhead.",
  r: 1.5,
  rot: false,
  props: {
    count: AP.int(4, 1, 12),
    radius: AP.num(3, 1, 12, 0.5),
    height: AP.num(3, 1, 12, 0.5),
  },
  pickR: (P: EditorProps) => P.radius!,
  build(h: EditorHandle, o: EditorResolved) {
    const r = o.P.radius!;
    areaAnimals("bat", h, o, o.P.count!, r, (a: ActorAnimal) => {
      a.orbit = {
        ...orbitAround(o, r, BAT_ORBIT_RADIUS, BAT_ORBIT_SPEED),
        y: o.y + o.P.height!,
        ph: rnd(0, TAU),
      };
    });
  },
});
