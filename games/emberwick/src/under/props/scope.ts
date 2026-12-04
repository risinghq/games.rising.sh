// ---- underground props: scope helpers ---------------------------------------------------
// Run `build` with emitters tagged for a zone and geometry going into that zone's batch.
import { B } from '../../core/geometry/builder.js';
import { CTX } from '../../props/context.js';
import { ugBatch } from '../state.js';

export function ugIn(zone: string, build: () => void) {
  const previousZone = CTX.zone;
  const previousUnderground = CTX.ug;
  const previousTarget = B.tgt;
  CTX.zone = zone;
  CTX.ug = true;
  B.to(ugBatch(zone));
  try {
    build();
  } finally {
    CTX.zone = previousZone;
    CTX.ug = previousUnderground;
    B.tgt = previousTarget;
  }
}

// Run `build` with every part occluding light, then restore the previous setting.
export function occluding(build: () => void) {
  const previous = B.occ;
  B.occ = 1;
  build();
  B.occ = previous;
}
