// The road (design §7 Route 46).


// ---------------------------------------------------------------- the road (design §7 Route 46 and parking)
// A one-way farm road off Route 46, out of Marlene at the tile's west edge, two lanes wide. It runs east along the
// patch: the patch's side drops families off (the patch's front is open between the stand's little gate and its east
// corner, so a family steps straight out into it) and the stand's side picks them up (a family waits on the stand's
// verge). At the lane's end both sides bend north and run up the beach into the fog behind the lighthouse (round to the
// car park, or home). The beach lot, when it's open, is a row of spaces on the sand south of the lane's end, down a spur
// off the patch's side. Folks walk the footpath on the stand's verge and cross to the patch at the gates.
// sim/traffic.js drives every car on it; the renderer draws them where the sim puts them.
export const ROAD = {
  z: -3.9, zStand: -4.8, walk: -5.75,            // the patch's side and the stand's side; the footpath
  west: -21, north: -21,                         // out of the fog; back into it up the beach
  // where each side bends north (x) and its radius: the beach road's lanes run at x 10.05 and 8.75, between the corn and
  // the sea, the stand's side round first so the two never run abreast in their bends
  bend: { patch: [8.1, 1.95] satisfies [number, number], stand: [7.4, 1.35] satisfies [number, number] },
  front: [-5.75, 6.6] satisfies [number, number],                         // the patch's open front (x from, to)
  // the spaces on each side, front (east) first: the drop-off along the patch's open front; the pick-up, a step from the
  // till and just past the little gate (the nearest the fog it can be without a long walk back along the line)
  stops: { patch: [3.45, 1.35, -0.75, -2.85, -4.95], stand: [-2.6, -4.7] },
  line: -19,                                     // (x) a pick-up car east of here is near enough for its family to walk to
  // the beach lot (when it's open): four spaces (T.season.parking.beach, a test keeps them equal) nose to the sea (x) at
  // z spots, down a spur off the patch's side (a right turn of radius `turn` at x `at`, a left turn of radius `bay` into
  // each space). Out: back out, up the spur to z `join`, and onto the patch's side `joinAt` radians round its bend.
  sand: { x: 9.85, at: 7.7, turn: 0.85, bay: 0.7, join: -2.6, joinAt: 0.87, spots: [-2.3, -1.2, -0.1, 1.0] },
  // where folks cross (x from, to): the giant's path, the patch's west path (and the grass to the giant), the little
  // gate, the patch's east path (and the way to the beach). A car never stops on one.
  crossings: [[-16.1, -14.9], [-11.5, -10.0], [-6.75, -5.75], [6.8, 8.0]] satisfies [number, number][],
};
