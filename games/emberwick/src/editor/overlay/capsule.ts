// ---- a closed outline round a line, with rounded ends, so a selected path stays visible --------
import type { EditorPoint } from "../../areas/types.js";
import { edCircle } from "./outline.js";

const CAPSULE_DEDUPE_DISTANCE = 1e-3;
const CAPSULE_POINT_CIRCLE_SEGMENTS = 24;
// Below this half-angle cosine a bend is too sharp to mitre; it is bevelled instead.
const MITRE_COS_LIMIT = 0.55;
const CAP_POINTS = 9;

function unitDirection(a: EditorPoint, b: EditorPoint): EditorPoint {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
}

const leftNormal = (d: EditorPoint): EditorPoint => [-d[1], d[0]];

// The offset down the left of seq: mitred at gentle bends, bevelled at sharp ones.
function capsuleSide(seq: EditorPoint[], r: number): EditorPoint[] {
  const out: EditorPoint[] = [];
  for (const [i, b] of seq.entries()) {
    const before = i > 0 ? leftNormal(unitDirection(seq[i - 1]!, b)) : null;
    const after =
      i < seq.length - 1 ? leftNormal(unitDirection(b, seq[i + 1]!)) : null;
    if (!before || !after) {
      const n = (before || after)!;
      out.push([b[0] + n[0] * r, b[1] + n[1] * r]);
      continue;
    }
    let mx = before[0] + after[0];
    let mz = before[1] + after[1];
    const mitreLength = Math.hypot(mx, mz);
    const cos = mitreLength / 2;
    if (cos < MITRE_COS_LIMIT) {
      out.push(
        [b[0] + before[0] * r, b[1] + before[1] * r],
        [b[0] + after[0] * r, b[1] + after[1] * r],
      );
      continue;
    }
    mx /= mitreLength;
    mz /= mitreLength;
    out.push([b[0] + (mx * r) / cos, b[1] + (mz * r) / cos]);
  }
  return out;
}

// Half a circle round the end e, from the left of d round to its right.
function capsuleCap(e: EditorPoint, d: EditorPoint, r: number): EditorPoint[] {
  const out: EditorPoint[] = [];
  const a0 = Math.atan2(d[1], d[0]);
  for (let k = 1; k <= CAP_POINTS; k++) {
    const a = a0 + Math.PI / 2 - (k / (CAP_POINTS + 1)) * Math.PI;
    out.push([e[0] + Math.cos(a) * r, e[1] + Math.sin(a) * r]);
  }
  return out;
}

export function capsule(pts: EditorPoint[], r: number): EditorPoint[] {
  const P = pts.filter(
    (p, i) =>
      i === 0 ||
      Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) >
        CAPSULE_DEDUPE_DISTANCE,
  );
  const [first, second] = P;
  if (!first || !second)
    return first
      ? edCircle(first[0], first[1], r, CAPSULE_POINT_CIRCLE_SEGMENTS)
      : [];
  const n = P.length;
  const reversed = P.slice().reverse();
  return [
    ...capsuleSide(P, r),
    ...capsuleCap(P[n - 1]!, unitDirection(P[n - 2]!, P[n - 1]!), r),
    ...capsuleSide(reversed, r),
    ...capsuleCap(first, unitDirection(second, first), r),
  ];
}
