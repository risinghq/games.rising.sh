// Where things stand, and where visitors go.


// ---------------------------------------------------------------- places
export const PLACES = {
  stand: { x: -5, z: -7.6, rect: [-6.8, -8.6, -3.2, -6.4] },          // farm stand (checkout)
  standFront: { x: -5, z: -6.5 },                                     // where the farmer rings up
  gran: { x: -7.0, z: -7.45 },                                        // Gran's till, at the end of the counter (visible from above)
  corral: { x: -3, z: -6.6 },                                         // wagon corral (the red wagon)
  barn: { x: -14, z: -14, rect: [-17.6, -17.1, -10.4, -10.9], door: { x: -14, z: -11.2 } },
  giant: { x: -15.5, z: 9, r: 3.4 },                                  // giant pumpkin corner
  giantView: { x: -12.4, z: 9 },                                      // where visitors stand to gawk
  sail: { x: -14.8, z: 9.6 },                                         // shade sail centre
  sign: { x: -13.2, z: 12.4 },                                        // the giant's sign
  scale: { x: -16.4, z: 17.1, rect: [-18.4, 15.2, -12, 19.5] },       // Q.S.C. Official Scale
  readout: { x: -14.9, z: 15.55 },
  weighmaster: { x: -13.2, z: 17.4 },
  pallets: { x0: -12, x1: -4, z: 17.6 },                              // rivals' giants line the north fence
  hives: [[-7.2, -16.2], [-5.6, -16.4], [-4.0, -16.1], [-2.4, -16.3], [-8.8, -16.2], [-0.8, -16.3]] satisfies [number, number][], // 4 built, 2 extra spots
  hivesRect: [-9.4, -17, -0.2, -15.5],
  maze: { x0: 0.3, z0: -19.8, x1: 8.3, z1: -7.4, entrance: { x: 4.3, z: -7.6 } },
  hayfort: { x: -8.2, z: -11.6 },
  scarecrow: { x: -1.6, z: 6 },
  gate: { x0: -2.0, x1: 0.4, z: -3.4 },
  standGate: { x0: -6.75, x1: -5.75, z: -3.4 },                      // the little gate by the stand: out to the till
  lane: { z: -4.35, x0: -20, x1: 8.1 },                              // the road (ROAD below); its footpath is at z -5.75
  lot: { x: -18.5, z: -4.6, rect: [-20, -7.8, -16, -3] },           // west lane; the car park itself is lost in Marlene
  beachLot: { x0: 8.2, x1: 10.6, z0: -3.1, z1: 3.6 },               // overflow parking on the sand (ROAD.sand)
  beach: { x0: 8.5, x1: 11.5 },
  kelp: { x: 10.2, z: 2.5 },
  // harbor seals swim in and out (no car): offshore, a lane of sea north of the beach lot and south of the dock; the
  // water's edge (the sea's surface, y -0.88, meets the beach's slope here) and the beach path up to the patch
  sea: { x: 13.6, z0: 3.4, z1: 5.0, edge: 10.4, up: { x: 9.4, z: 3.9 } },
  dock: { x: 13, z: 6 },
  boat: { x: 14.6, z: 8 },
  lighthouse: { x: 16.6, z: -16.2, r: 1.5 },
  whale: { x: 17.5, z: 1 },
  farmhome: { x: -11.5, z: -6.4 },                                   // where the farmer idles off-season
};

// Spots where things can be lost, land, or sprout (lost joey, swarm, volunteer vine).
export const HIDEOUTS = {
  hayfort: { x: -8.2, z: -11.6 }, sail: { x: -14.8, z: 9.6 }, mazeEdge: { x: 2.6, z: -8.2 }, barnDoor: { x: -14, z: -10.9 },
  wagon: { x: -3, z: -6.6 }, stand: { x: -6.6, z: -7 }, scarecrow: { x: -1.6, z: 6.4 }, hives: { x: -4.8, z: -15.4 },
};
export const SWARM_SPOTS = {
  scarecrow: { x: -1.6, y: 2.5, z: 6 }, sail: { x: -14.8, y: 3.6, z: 9.6 }, cupola: { x: -14, y: 5.9, z: -14 },
  giantStem: { x: -15.4, y: 2.0, z: 9 }, weighmasterHat: { x: -13.0, y: 4.4, z: 17.6 },
};
export const VINE_SPOTS = {
  barnRoof: { x: -14, y: 5.2, z: -13 }, dockEnd: { x: 16.1, y: -0.3, z: 6 },
  lighthouse: { x: 15.6, y: 2.8, z: -15.2 }, maze: { x: 5.4, y: 0, z: -12.2 },
};
