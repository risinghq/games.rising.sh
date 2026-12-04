// ---- The Gilded Goose: spec, facade, taproom, guest rooms and yard ----
import { PAT } from '../../core/materials/pattern_ids_uniforms.js';
import { buildRect } from '../../build/rectangular/plan.js';
import { V, dr, wn } from '../state.js';
import { hangInnSign } from './facade.js';
import { furnishInnTaproom } from './taproom.js';
import { furnishInnGuestRooms } from './guest_rooms.js';
import { furnishInnYard } from './yard.js';


export function buildInn() {
  V.inn = buildRect({
    id: "inn",
    name: "The Gilded Goose",
    sub: "Tavern & lodging",
    x: -2,
    z: -21,
    rot: 0,
    w: 15,
    d: 10,
    levels: [0.2, 3.4],
    wallTop: 6.25,
    floorNames: ["Taproom", "Guest rooms"],
    mapColor: 0xb4553a,
    style: {
      ext: 0xeadcbc,
      extPat: PAT.PLASTER,
      int: 0xd9c9a6,
      intPat: PAT.PLASTER,
      timber: 0x4a3020,
      plinth: { h: 0.75, c: 0x8b857a },
      wainscot: 0x6e4a2e,
      trim: 0x4a3020,
      sill: 0x6e4a2e,
    },
    styleUp: {
      ext: 0xf2e4c2,
      extPat: PAT.PLASTER,
      int: 0xe4d6b6,
      intPat: PAT.PLASTER,
      timber: 0x4a3020,
      trim: 0x4a3020,
    },
    open: {
      S: [
        [0, dr(-2.5, 1.3, { h: 2.3, color: 0x6b3a24 })],
        [0, wn(-5.6, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })],
        [0, wn(1.1, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })],
        [0, wn(4.8, { w: 1.1, h: 1.3, shutters: 0x4a6a3a })],
        [1, wn(-5.0, { w: 0.9, h: 1.1, b: 0.9, flowers: true })],
        [1, wn(-0.6, { w: 0.9, h: 1.1, b: 0.9, flowers: true })],
        [1, wn(3.6, { w: 0.9, h: 1.1, b: 0.9, flowers: true })],
      ],
      N: [
        [0, wn(3.0)],
        [0, wn(5.7, { w: 0.8 })],
        [1, wn(-4.9, { w: 0.9 })],
        [1, wn(-0.3, { w: 0.9 })],
        [1, wn(3.8, { w: 0.9 })],
      ],
      E: [
        [0, wn(3.6, { w: 0.9 })],
        [0, wn(-3.6, { w: 0.9 })],
        [1, wn(3.3, { w: 0.9 })],
        [1, wn(-3.5, { w: 0.8 })],
      ],
      W: [
        [0, wn(-3.3, { w: 0.9 })],
        [0, wn(3.3, { w: 0.9 })],
        [1, wn(-2.4, { w: 0.9 })],
      ],
    },
    stairs: [
      {
        from: 0,
        x: 6.45,
        z: 0,
        ry: 0,
        w: 1.2,
        len: 4.4,
        open: "L",
        rails: [
          [5.72, -2.25, 5.72, 2.05],
          [5.72, -2.25, 7.2, -2.25],
        ],
      },
    ],
    cellar: {
      hole: [0.95, -4.72, 5.45, -3.32],
      rails: [
        [0.93, -3.28, 5.45, -3.28],
        [0.93, -4.7, 0.93, -3.28],
      ],
    },
    parts: [
      {
        f: 1,
        a: [-7.2, 1.9],
        b: [5.6, 1.9],
        ops: [
          { d: 2.7, w: 0.95 },
          { d: 6.9, w: 0.95 },
          { d: 10.8, w: 0.95 },
        ],
      },
      { f: 1, a: [-2.6, 1.82], b: [-2.6, -4.7] },
      { f: 1, a: [2.0, 1.82], b: [2.0, -4.7] },
    ],
    roof: {
      type: "gable",
      axis: "x",
      pitch: 40,
      oh: 0.6,
      c: 0xb4553a,
      pat: PAT.TILE,
      timber: 0x4a3020,
      gableWindow: true,
    },
    chimneys: [{ x: -6.85, z: 0.5, from: 5.8, top: 11.4, w: 1.0, d: 1.3 }],
    onWall: (b, k, f, g) => {
      if (k === "S" && f === 0) hangInnSign();
    },
    furnish: (b, f) => {
      if (f === 0) furnishInnTaproom();
      else furnishInnGuestRooms();
    },
    exterior: (b) => furnishInnYard(),
  });
}
