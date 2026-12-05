import { hypot } from "../fmath";
import { isRandomMapId, randomMapDef } from "../mapgen";
import { Terrain } from "../types";
import type { MapDef, Pt } from "./def";
import { valueNoise } from "./noise";

const G = Terrain.Ground;
const OPEN = [Terrain.Ground, Terrain.Rough, Terrain.Forest];
const LAND = [Terrain.Ground, Terrain.Rough, Terrain.Forest, Terrain.Rock];

// ------------------------------------------------------------------ maps ---

export const MAPS: MapDef[] = [
  {
    id: "proving-grounds",
    name: "Proving Grounds",
    biome: "temperate",
    size: 48,
    blurb:
      "The classic: rock ridges, one contested field. Learn the ropes here.",
    hq: [4, 40],
    seed: 5,
    uplinks: [[35.5, 35.5]], // the open corners either side of the ridge
    dropSites: [
      [20.5, 28.5],
      [30.5, 30.5],
      [8.5, 22.5],
    ], // below the ridge gap, the south shoulder, the west flank
    paint() {
      /* painted by createClassicTerrain (kept tile-exact for the test suite) */
    },
  },
  {
    id: "riverlands",
    name: "Riverlands",
    biome: "temperate",
    size: 56,
    blurb: "A wide river splits the valley. One bridge, two muddy fords.",
    hq: [4, 48],
    seed: 11,
    uplinks: [
      [28, 28],
      [45.5, 45.5],
    ], // the bridge at the centre and the two fords
    dropSites: [
      [24.5, 33.5],
      [16.5, 21.5],
      [34.5, 44.5],
    ], // the bridgehead, the west bank by the ford, the south expansion
    paint(p) {
      // meandering river from the NW corner to the centre (mirrored to SE)
      const river: Pt[] = [
        [-2, 1],
        [5, 6],
        [11, 13],
        [17, 16],
        [23, 23],
        [28, 28],
      ];
      p.stroke(river, 4.2, Terrain.Water, 0.2);
      // banks: reeds and mud along the water, woods behind
      p.stroke(river, 7, Terrain.Rough, 0.35, [G]);
      p.blob(12, 27, 3.4, Terrain.Forest, 0.45, OPEN);
      p.blob(27, 42, 3.8, Terrain.Forest, 0.45, OPEN);
      p.blob(3, 21, 3, Terrain.Forest, 0.45, OPEN);
      p.blob(39, 51, 3.2, Terrain.Forest, 0.45, OPEN);
      p.blob(18, 52, 2.2, Terrain.Forest, 0.45, OPEN);
      // rocky outcrops shaping the approaches
      p.blob(21, 45, 2.2, Terrain.Rock, 0.4, OPEN);
      p.blob(8, 33, 1.6, Terrain.Rock, 0.4, OPEN);
      p.blob(33, 35, 1.8, Terrain.Rock, 0.3, OPEN);
      // crossings: a stone bridge at the centre, shallow fords near the ends
      p.stroke(
        [
          [23, 32],
          [32, 23],
        ],
        2.2,
        Terrain.Bridge,
        0,
        [Terrain.Water],
      );
      p.stroke(
        [
          [23, 32],
          [32, 23],
        ],
        2.2,
        Terrain.Road,
        0,
        [G, Terrain.Rough, Terrain.Forest],
      );
      p.stroke(
        [
          [8, 14],
          [13, 9],
        ],
        3,
        Terrain.Shallows,
        0.1,
        [Terrain.Water],
      );
      // roads from each HQ to the bridge
      p.stroke(
        [
          [6, 49],
          [11, 46],
          [16, 40],
          [21, 35],
          [23.5, 32],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      // resources: home field, natural expansion, contested crystals
      p.blob(13, 44, 2.1, Terrain.Scrap, 0.25);
      p.blob(5, 36, 1.7, Terrain.Scrap, 0.25);
      p.blob(19, 30, 1.5, Terrain.Crystal, 0.2);
      p.blob(34, 46, 1.6, Terrain.Scrap, 0.25);
    },
  },
  {
    id: "dune-sea",
    name: "Dune Sea",
    biome: "desert",
    size: 56,
    blurb: "Open sands between towering mesas. Three lanes, rich wrecks.",
    hq: [4, 48],
    seed: 23,
    uplinks: [[41.5, 41.5]], // out on the two open flanks (the oasis holds the centre)
    dropSites: [
      [24.5, 31.5],
      [31.5, 36.5],
      [22.5, 35.5],
    ], // the oasis approaches and the near crystals
    paint(p) {
      // two great mesas flank the central corridor
      p.blob(17, 23, 6.2, Terrain.Rough, 0.3, [G]);
      p.blob(17, 23, 4.8, Terrain.Rock, 0.3);
      p.blob(9, 13, 3, Terrain.Rough, 0.3, [G]);
      p.blob(9, 13, 2, Terrain.Rock, 0.35);
      p.blob(25, 45, 2.6, Terrain.Rough, 0.3, [G]);
      p.blob(25, 45, 1.7, Terrain.Rock, 0.35);
      // oases: a central pool with palms, and corner springs
      p.blob(27.5, 27.5, 3.6, Terrain.Forest, 0.3, [G, Terrain.Rough]);
      p.blob(27.5, 27.5, 2.1, Terrain.Water, 0.2);
      p.blob(4, 4, 3.2, Terrain.Forest, 0.35, [G]);
      p.blob(3, 3, 2, Terrain.Water, 0.3);
      // dusty tracks along the central corridor, swinging round the oasis
      p.stroke(
        [
          [6, 49],
          [12, 44],
          [18, 38],
          [22, 34],
          [25, 32.5],
          [31, 31],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      // resources
      p.blob(13, 44, 2.1, Terrain.Scrap, 0.25);
      p.blob(4, 35, 1.8, Terrain.Scrap, 0.25);
      p.blob(8, 24, 1.5, Terrain.Scrap, 0.25);
      p.blob(22, 35, 1.5, Terrain.Crystal, 0.2);
      p.blob(34, 44, 1.5, Terrain.Crystal, 0.2);
      // scree fields slow the flanks
      p.scatter(30, 36, 50, 54, 5, 1.6, Terrain.Rough, [G]);
    },
  },
  {
    id: "frostbite",
    name: "Frostbite",
    biome: "arctic",
    size: 48,
    blurb: "A frozen sea in the middle. Short, brutal and hover-friendly.",
    hq: [4, 40],
    seed: 37,
    uplinks: [[35.5, 35.5]], // the two lanes around the frozen sea, by the lane crystals
    dropSites: [
      [9.5, 13.5],
      [29.5, 35.5],
      [12.5, 22.5],
    ], // a lane crystal, the south lane, the western shallows
    paint(p) {
      // central icy sea — ground armies must skirt it
      p.blob(23.5, 23.5, 9.5, Terrain.Water, 0.18);
      p.blob(23.5, 23.5, 11.5, Terrain.Shallows, 0.2, [G]);
      // snowy pine woods
      p.blob(15, 38, 2.4, Terrain.Forest, 0.4, OPEN);
      p.blob(5, 26, 3, Terrain.Forest, 0.45, OPEN);
      p.blob(26, 44, 2.6, Terrain.Forest, 0.45, OPEN);
      p.blob(2, 12, 2.4, Terrain.Forest, 0.45, OPEN);
      // ridges near the bases
      p.stroke(
        [
          [12, 30],
          [9, 31],
          [7, 33],
        ],
        1.8,
        Terrain.Rock,
        0.3,
        OPEN,
      );
      p.blob(34, 41, 1.8, Terrain.Rock, 0.4, OPEN);
      // slush in the lanes
      p.blob(8, 8, 3, Terrain.Rough, 0.4, [G]);
      p.blob(20, 42, 2, Terrain.Rough, 0.4, [G]);
      // plowed road
      p.stroke(
        [
          [6, 41],
          [11, 42],
          [18, 43],
          [24, 44],
        ],
        1.8,
        Terrain.Road,
        0,
        OPEN,
      );
      // resources: home field, contested crystal in each lane
      p.blob(11, 36, 2, Terrain.Scrap, 0.25);
      p.blob(9, 9, 1.6, Terrain.Crystal, 0.2);
      p.blob(3, 31, 1.4, Terrain.Scrap, 0.25);
    },
  },
  {
    id: "ashlands",
    name: "Ashlands",
    biome: "volcanic",
    size: 64,
    blurb:
      "Lava rivers carve three plateaus. Bridges are choke points; air rules.",
    hq: [5, 55],
    seed: 53,
    uplinks: [[44.5, 44.5]], // the outer plateaus, past the bridges
    dropSites: [
      [27.5, 33.5],
      [12.5, 30.5],
      [32.5, 40.5],
    ], // the central plateau, the west plateau, below the south bridge
    paint(p) {
      // a lava river between the blue plateau and the central one (mirrored)
      const lava: Pt[] = [
        [-2, 12],
        [8, 21],
        [16, 27],
        [26, 38],
        [36, 46],
        [44, 55],
        [52, 66],
      ];
      p.stroke(lava, 3.6, Terrain.Water, 0.25);
      p.stroke(lava, 6.5, Terrain.Rough, 0.4, [G]);
      // metal bridges across
      p.stroke(
        [
          [9, 26],
          [14, 21],
        ],
        2.2,
        Terrain.Bridge,
        0,
        [Terrain.Water],
      );
      p.stroke(
        [
          [9, 26],
          [14, 21],
        ],
        2.2,
        Terrain.Road,
        0,
        OPEN,
      );
      p.stroke(
        [
          [30, 47],
          [35, 42],
        ],
        2.2,
        Terrain.Bridge,
        0,
        [Terrain.Water],
      );
      p.stroke(
        [
          [30, 47],
          [35, 42],
        ],
        2.2,
        Terrain.Road,
        0,
        OPEN,
      );
      // plated roads from the HQ to both bridges
      p.stroke(
        [
          [7, 56],
          [10, 48],
          [11, 36],
          [11.5, 24],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      p.stroke(
        [
          [8, 57],
          [18, 53],
          [28, 50],
          [32, 45],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      // obsidian spires and dead woods
      p.blob(20, 58, 2.2, Terrain.Rock, 0.4, OPEN);
      p.blob(3, 42, 2.4, Terrain.Rock, 0.4, OPEN);
      p.blob(31.5, 31.5, 2.2, Terrain.Rock, 0.3, OPEN);
      p.blob(22, 31, 2.4, Terrain.Forest, 0.45, OPEN);
      p.blob(16, 44, 2.8, Terrain.Forest, 0.45, OPEN);
      p.blob(4, 5, 3, Terrain.Forest, 0.45, OPEN);
      // resources: home, safe expansion, contested crystal on the centre plateau
      p.blob(14, 51, 2.2, Terrain.Scrap, 0.25);
      p.blob(4, 32, 1.8, Terrain.Scrap, 0.25);
      p.blob(24, 24, 1.6, Terrain.Crystal, 0.2, LAND);
      p.blob(17, 12, 1.8, Terrain.Scrap, 0.25, LAND);
    },
  },
  {
    id: "compass-rose",
    name: "Compass Rose",
    biome: "arctic",
    size: 72,
    blurb:
      "Four players, one in each corner. Frozen streams split the quadrants: every side for itself.",
    // blue's corner, bottom left; green's top left, red's top right, purple's bottom right (sides.ts)
    hq: [5, 64],
    players: 4,
    seed: 89,
    // painted in blue's quarter (bottom left); the Painter turns every stroke onto the other three.
    // Each relay is copied four ways: the centre one is its own copy (one relay), and each bridge's
    // sits between two neighbours (this one between blue and green, its copies round the compass)
    uplinks: [
      [36, 36],
      [18, 34.5],
    ],
    dropSites: [
      [24.5, 50.5],
      [30.5, 40.5],
      [10.5, 41.5],
    ], // mid-quarter, the gap to the centre, by the ford
    lastStand: false,
    bannedMutators: ["robotlove"],
    banReason: "Robot Love needs exactly two sides",
    starSecs: 900,
    paint(p) {
      // a frozen stream in from the west edge's midpoint (blue's and green's border): its copies
      // run in from the other three edges, offset like a pinwheel, and stop short of the centre
      const stream: Pt[] = [
        [-2, 33],
        [6, 34.5],
        [13, 33.6],
        [20, 34.6],
        [26, 34.4],
        [29.6, 35.6],
      ];
      p.stroke(stream, 3.4, Terrain.Water, 0.2);
      p.stroke(stream, 6.2, Terrain.Rough, 0.35, [G]);
      // the centre: an open plateau (the relay), slush round it, four rich crystals
      p.blob(36, 36, 5.2, G, 0.15, [Terrain.Rough]);
      p.blob(36, 36, 9.5, Terrain.Rough, 0.3, [G]);
      p.blob(36, 36, 6.5, G, 0.12, [Terrain.Rough]);
      p.rect(33, 38, 33, 38, Terrain.Crystal);
      // crossings: a timber bridge mid-stream, a shallow ford out by the edge
      p.stroke(
        [
          [18, 30],
          [18, 39],
        ],
        2.2,
        Terrain.Bridge,
        0,
        [Terrain.Water],
      );
      p.stroke(
        [
          [18, 30],
          [18, 39],
        ],
        2.2,
        Terrain.Road,
        0,
        [G, Terrain.Rough, Terrain.Forest],
      );
      p.stroke(
        [
          [5, 30.5],
          [5, 38.5],
        ],
        3,
        Terrain.Shallows,
        0.1,
        [Terrain.Water],
      );
      // snowy pine woods and rock outcrops shaping the approaches
      p.blob(21, 57, 2.6, Terrain.Forest, 0.45, OPEN);
      p.blob(10, 49.5, 2.2, Terrain.Forest, 0.45, OPEN);
      p.blob(30, 63, 2.3, Terrain.Forest, 0.45, OPEN);
      p.blob(25.5, 41.5, 1.7, Terrain.Forest, 0.4, OPEN);
      p.blob(2.5, 60, 2, Terrain.Forest, 0.45, OPEN);
      p.blob(17, 45.5, 1.8, Terrain.Rock, 0.4, OPEN);
      p.blob(28.5, 53.5, 1.7, Terrain.Rock, 0.35, OPEN);
      p.blob(13.5, 68.5, 1.3, Terrain.Rock, 0.4, OPEN);
      p.scatter(20, 44, 32, 52, 3, 1.3, Terrain.Rough, [G]);
      // plowed roads from the HQ to the bridge and toward the centre
      p.stroke(
        [
          [8, 63],
          [12, 56],
          [16, 47],
          [18, 39],
        ],
        1.8,
        Terrain.Road,
        0,
        OPEN,
      );
      p.stroke(
        [
          [9, 65],
          [18, 57],
          [25, 49.5],
          [30.5, 42.5],
        ],
        1.8,
        Terrain.Road,
        0,
        OPEN,
      );
      // resources: a home field, a second one out by the ford, contested crystals toward the centre
      p.blob(14, 60, 2.1, Terrain.Scrap, 0.25);
      p.blob(6, 45, 1.8, Terrain.Scrap, 0.25);
      p.blob(24.5, 45.5, 1.4, Terrain.Crystal, 0.2);
    },
  },
  {
    id: "archipelago",
    name: "Archipelago",
    biome: "tropical",
    size: 108,
    blurb:
      "Island Uplinks only troops can take: fly them in by Condor. Two bridges.",
    hq: [14, 88],
    seed: 71,
    // island relays: infantry only, paid while crewed; the richer ones sit
    // farther from every shore (home islands lie off each side's own coast)
    uplinks: [
      { at: [54, 54], infantryOnly: true, income: 5, charge: 0.04 }, // the centre island
      { at: [6.5, 35], infantryOnly: true, income: 2.5, charge: 0.025 }, // blue's home isle in the NW gulf (red's in the SE)
      { at: [35, 8.5], infantryOnly: true, income: 2.5, charge: 0.025 }, // red's home isle in the NW gulf (blue's in the SE)
      { at: [18, 18.5], infantryOnly: true, income: 3.5, charge: 0.03 }, // the outer isle, out in the gulf
    ],
    dropSites: [
      [36, 56],
      [28, 70],
      [58, 82],
    ], // bridge 1's landing, the inland flank, bridge 2's landing
    startUnits: ["condor"],
    squadAboard: true,
    lifeline: true,
    islands: true,
    hqTrickle: 3,
    bannedMutators: ["airwar"],
    lastStand: false,
    starSecs: 720,
    paint(p) {
      const S = p.w.width;
      const V = S * Math.SQRT2; // the long diagonal, NW corner (0) to SE corner (V)
      const deep = Terrain.Deep;
      // the sea: a channel along the NW–SE diagonal between the two coasts —
      // necked at the two bridges, a lagoon round the centre island — opening
      // into a wide gulf in each empty corner
      const halfWidth = (v: number): number => {
        const dv = Math.abs(v - V / 2);
        if (dv <= 4) return 14;
        if (dv <= 12) return 14 - ((dv - 4) / 8) * 5;
        return 9;
      };
      for (let ty = 0; ty < S; ty++)
        for (let tx = 0; tx < S; tx++) {
          const x = tx + 0.5;
          const y = ty + 0.5;
          const u = (x - y) / Math.SQRT2;
          const v = (x + y) / Math.SQRT2;
          const dv = Math.abs(v - V / 2);
          // ragged coasts, kept straight where the bridges cross
          const calm = dv > 13 && dv < 21 ? 0.15 : 1;
          const rag = (valueNoise(x * 0.18, y * 0.18, p.seed) - 0.5) * 4 * calm;
          const h = halfWidth(v) + rag;
          // the NW gulf (the Painter mirrors it into the SE): a bay 40 tiles
          // round the corner, its shore swung in and out by broad headlands
          // and coves, fading out short of the necks so they keep their shape
          const gulf =
            40 -
            hypot(x - 8, y - 8) +
            (valueNoise(x * 0.06, y * 0.06, p.seed + 12) - 0.5) * 10 +
            rag -
            Math.max(0, 28 - dv) * 1.5;
          if (Math.abs(u) < h || gulf > 0) p.set(tx, ty, deep);
          else if (Math.abs(u) < h + 1.3 || gulf > -1.3)
            p.set(tx, ty, Terrain.Water, [G]); // a shelf of shallow water off every coast
        }
      // the islands, each a few overlapping lobes (the first holds the relay):
      // a shelf of water, a walkable top at least 4 tiles round each relay
      const island = (lobes: [number, number, number][], wobble = 0.16) => {
        for (const [cx, cy, r] of lobes)
          p.blob(cx, cy, r + 1.4, Terrain.Water, wobble, [deep]);
        for (const [cx, cy, r] of lobes)
          p.blob(cx, cy, r, G, wobble, [deep, Terrain.Water]);
      };
      island([[54, 54, 5.2]], 0.12); // the centre island
      island([
        [18, 18.5, 5.2],
        [13.8, 14, 2.9],
        [22.2, 22.4, 2.2],
      ]); // the outer isle: the biggest, long and ragged
      island([
        [6.5, 35, 4.9],
        [3.8, 30.6, 2],
        [10.4, 37.6, 2.2],
      ]); // blue's home isle
      island([
        [35, 8.5, 5],
        [33.4, 13.4, 2.3],
      ]); // red's home isle: rounder
      // island cover: woods for squads to hold in, scree to dodge round
      p.blob(52.5, 56.5, 1.6, Terrain.Forest, 0.4, [G]);
      p.blob(13.6, 13.8, 2, Terrain.Forest, 0.4, [G]);
      p.blob(22.4, 22.6, 1.2, Terrain.Rough, 0.4, [G]);
      p.blob(10.6, 37.8, 1.5, Terrain.Forest, 0.4, [G]);
      p.blob(37.6, 5.6, 1.4, Terrain.Forest, 0.4, [G]);
      p.blob(33.2, 13.6, 1.2, Terrain.Rough, 0.3, [G]);
      // and the scenery between them: reef shoals, and sea stacks no unit can stand on
      const stack = (cx: number, cy: number, r: number) => {
        p.blob(cx, cy, r + 1.2, Terrain.Water, 0.3, [deep]);
        p.blob(cx, cy, r, Terrain.Rock, 0.3, [deep, Terrain.Water]);
      };
      p.blob(28.5, 29.5, 2.4, Terrain.Water, 0.4, [deep]);
      p.blob(4.5, 4.5, 2, Terrain.Water, 0.4, [deep]);
      stack(9.5, 2.8, 0.9);
      stack(4, 11.5, 0.7);
      stack(2.6, 20, 0.8);
      stack(31, 35, 0.9);
      // the two bridges (one stroke: the Painter mirrors it), straight across the necks
      p.stroke(
        [
          [33.4, 50.6],
          [50.6, 33.4],
        ],
        2.4,
        Terrain.Bridge,
        0,
        [deep, Terrain.Water],
      );
      // roads from the HQ to both bridgeheads
      p.stroke(
        [
          [16, 88],
          [22, 78],
          [27, 66],
          [31, 56],
          [33.6, 50.4],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      p.stroke(
        [
          [18, 90],
          [30, 88],
          [42, 84],
          [52, 79],
          [57.6, 74.4],
        ],
        2,
        Terrain.Road,
        0,
        OPEN,
      );
      // the mainland: woods, rock outcrops and mud shaping the lanes
      p.blob(36, 74, 3.2, Terrain.Forest, 0.45, OPEN);
      p.blob(20, 56, 3, Terrain.Forest, 0.45, OPEN);
      p.blob(46, 94, 2.8, Terrain.Forest, 0.45, OPEN);
      p.blob(8, 56, 2.4, Terrain.Forest, 0.45, OPEN);
      p.blob(6, 100, 2.6, Terrain.Forest, 0.45, OPEN);
      p.blob(28, 80, 1.8, Terrain.Rock, 0.4, OPEN);
      p.blob(42, 64, 2, Terrain.Rock, 0.35, OPEN);
      p.blob(12, 66, 1.6, Terrain.Rock, 0.4, OPEN);
      p.blob(56, 90, 1.7, Terrain.Rock, 0.4, OPEN);
      p.blob(30, 102, 1.5, Terrain.Rock, 0.4, OPEN);
      p.scatter(22, 60, 40, 72, 4, 1.4, Terrain.Rough, [G]);
      // resources are scarce: one home field and a crystal patch by bridge 1
      p.rect(21, 91, 23, 93, Terrain.Scrap); // 9 tiles, 13,500 scrap
      p.rect(29, 58, 30, 58, Terrain.Crystal); // 2 rich tiles out by the bridge
    },
  },
];

/** A map by id: a built-in one, or a generated one ("random-<biome>-<code>", mapgen.ts); else the first map. */
export const mapById = (id: string): MapDef =>
  MAPS.find((m) => m.id === id) ??
  (isRandomMapId(id) ? randomMapDef(id) : null) ??
  MAPS[0]!;

/** Is this a map id the game can build: a built-in map, or a well-formed generated one? */
export const isKnownMapId = (id: string): boolean =>
  MAPS.some((m) => m.id === id) ||
  (isRandomMapId(id) && randomMapDef(id) !== null);
