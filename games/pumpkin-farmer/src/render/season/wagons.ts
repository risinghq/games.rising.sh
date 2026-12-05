// Wagons: in the corral (one per free wagon, up to 4), strays in the rows, and your restock wagon behind you.
import { PLACES } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import type { Pools } from "./pools.js";

export function drawWagons(K: Kit, { putWagon, putPump }: Pools, s: State) {
  const W = s.season.wagons;
  for (let i = 0; i < Math.min(4, W.free); i++)
    putWagon(
      PLACES.corral.x + (i % 2) * 0.35 - 0.2,
      PLACES.corral.z + Math.floor(i / 2) * 0.62 - 0.3,
      0.2 + i * 0.12,
    );
  for (const w of W.strays) putWagon(w.x, w.z, (w.x * 7) % 3);
  const F = K.cast.farmer;
  if (s.season.farmer.carry === "wagon" && F) {
    const r = F.root,
      yaw = r.rotation.y,
      bx = r.position.x - Math.sin(yaw) * 0.95,
      bz = r.position.z - Math.cos(yaw) * 0.95;
    putWagon(bx, bz, yaw + Math.PI / 2);
    for (let i = 0; i < 4; i++)
      putPump(
        bx + Math.cos(yaw) * (i % 2 ? 0.16 : -0.16),
        0.6 + (i > 1 ? 0.14 : 0),
        bz - Math.sin(yaw) * (i % 2 ? 0.16 : -0.16),
        "classic",
        0.7,
      );
  }
}
