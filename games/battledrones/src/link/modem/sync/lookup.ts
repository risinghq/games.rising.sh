import type { ModemMode } from "../../transport";
import { DECIM, RHO_KEEP, RHO_MARGIN, type CorrBand } from "./band";
import type { Recorr } from "./candidates";

/**
 * Re-correlate around an expected sync (useful start e, input frames): the
 * maximum within ±R decimated samples, the first-path rule, the mode. False
 * until ρ is known past the window.
 */
export function recorrelate(
  c: CorrBand,
  e: number,
  R: number,
  F: number,
  out: Recorr,
): boolean {
  const mid = Math.round(e / DECIM);
  if (c.done <= mid + R) return false;
  let best = mid - R;
  let rb = -1;
  for (let n = mid - R; n <= mid + R; n++) {
    const v = c.peakBits(n);
    if (v > rb) {
      rb = v;
      best = n;
    }
  }
  const r = c.peak(best);
  out.rho = r;
  out.mode = null;
  out.t = e;
  if (r < RHO_KEEP) return true;
  const a = c.rho("robust", best);
  const b = c.rho("fast", best);
  const mode: ModemMode = a > b ? "robust" : "fast";
  if (Math.abs(a - b) >= RHO_MARGIN) out.mode = mode;
  out.t = c.firstPath(best, mode, F);
  return true;
}

/** The maximum of one pattern's ρ over input frames [from, to), for the self-monitor: [rho, first-path frame]. */
export function findIn(
  c: CorrBand,
  mode: ModemMode,
  from: number,
  to: number,
  F: number,
  out: Recorr,
): boolean {
  const n0 = Math.ceil(from / DECIM);
  const n1 = Math.floor(to / DECIM);
  if (c.done < n1) return false;
  let best = n0;
  let rb = -1;
  for (let n = n0; n < n1; n++) {
    const v = c.rhoBits(mode, n);
    if (v > rb) {
      rb = v;
      best = n;
    }
  }
  const r = n1 > n0 ? c.rho(mode, best) : -Infinity;
  out.rho = r;
  out.mode = mode;
  out.t = r > 0 ? c.firstPath(best, mode, F) : from;
  return true;
}
