import { MOUTH } from "../../core/terrain/layout.js";
import { hayBale, lampPost } from "../../props/specialty_fixtures.js";
import { cart, woodpile } from "../../props/outdoor.js";
import { addPath } from "../../world/ground.js";

const LAMP_POST_SPOTS: [number, number][] = [
  [-13, 6.6],
  [-26, 8.0],
  [-40, 9.2],
  [-54, 9.6],
  [13, 6.8],
  [25, 8.2],
  [55.5, 10.2],
  [-6.5, -12.5],
  [-19, -17],
  [17.5, -16.5],
  [11.5, 13.0],
  [-17.5, 11.5],
  [29, 16],
  [3.8, -12.0],
];

// Trodden paths: width, then waypoints from one end to the other.
const ROAD_PATHS: { width: number; points: [number, number][] }[] = [
  {
    width: 3.6,
    points: [
      [-92, 10],
      [-60, 9],
      [-40, 7.4],
      [-24, 6.0],
      [-12, 4.6],
      [-8.6, 3.2],
    ],
  },
  {
    width: 3.6,
    points: [
      [8.6, 3.2],
      [16, 4.6],
      [28, 6.2],
      [36.5, 6.6],
    ],
  },
  {
    width: 3.0,
    points: [
      [53.5, 6.8],
      [58, 8.2],
      [63, 10.8],
      [66.5, 13.5],
    ],
  },
  {
    width: 2.6,
    points: [
      [-1.2, -8.8],
      [-3.2, -13],
      [-4.5, -16.6],
    ],
  },
  {
    width: 2.4,
    points: [
      [-9.0, -2.6],
      [-13, -2.4],
      [-16.6, -2.0],
    ],
  },
  {
    width: 2.4,
    points: [
      [-6.4, -6.6],
      [-14, -13.5],
      [-22, -20],
      [-28, -25],
      [-30, -26.2],
    ],
  },
  {
    width: 2.4,
    points: [
      [6.3, -6.6],
      [14, -14],
      [21, -21],
      [26, -25.2],
    ],
  },
  {
    width: 2.4,
    points: [
      [13, 4.5],
      [17, 1.5],
      [19.0, -1.0],
    ],
  },
  {
    width: 2.4,
    points: [
      [22, 4.8],
      [25.5, 0.2],
    ],
  },
  {
    width: 2.4,
    points: [
      [6.4, 6.6],
      [11, 11],
      [15, 15.6],
    ],
  },
  {
    width: 2.2,
    points: [
      [-15.5, 4.8],
      [-18.5, 10.5],
      [-19, 16.4],
    ],
  },
  {
    width: 2.2,
    points: [
      [28, 6.5],
      [29.5, 14],
      [30, 21],
      [30.2, 25.8],
    ],
  },
  {
    width: 2.0,
    points: [
      [36.5, 27],
      [40.5, 28],
    ],
  },
];
const MOUTH_PATH_WIDTH = 2.2;
const MOUTH_PATH_APPROACH: [number, number][] = [
  [-22, -20],
  [-20.5, -26.5],
  [-17, -33],
  [-12.5, -39],
  [-9.6, -42.4],
];
const MOUTH_PATH_END_OFFSET_Z = 3.2;

export function placeLampPosts() {
  for (const [x, z] of LAMP_POST_SPOTS) lampPost(x, z);
}

export function addRoadPaths() {
  for (const { width, points } of ROAD_PATHS) addPath(width, points);
  addPath(MOUTH_PATH_WIDTH, [
    ...MOUTH_PATH_APPROACH,
    [MOUTH.x, MOUTH.z + MOUTH_PATH_END_OFFSET_Z],
  ]);
}

export function placeRoadsideProps() {
  cart(-44, 4, 1.2);
  woodpile(-9.5, 22.2, 0.3);
  hayBale(55.5, 17.5, 0.5);
  hayBale(56.1, 16.8, 1.6, 0.5);
  hayBale(55.2, 16.6, 1.1);
}
