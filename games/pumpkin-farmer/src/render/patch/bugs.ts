// [E] the bug hunt (plan §3.14, rulings R18). A row's squash bugs crawl round their cluster; while a bug hunt is open
// on the row (K.hunt, which render/hands.js keeps from the UI's 'hunt/start') they are where the hunt has them, a
// little bigger so a thumb can see them: crawling or running for a leaf, under a leaf (a back end peeking out of its
// rim), squished (flat for a moment; the splat is render/hands.js's). The hunt starts with its bugs where they crawled.
import { PI, clamp, hideAt } from "../kit.js";
import { seatBugs, FLEE, HID, DEAD } from "../../sim/hunt.js";
import { N, BUGS, HUNT_SCALE } from "./constants.js";
import type { PatchContext } from "./context.js";
import type { RowLay } from "./layout.js";
import { m4, q, e, p, sc } from "./scratch.js";
import type { RowState } from "./types.js";

const crawlAt = (
  lay: RowLay,
  b: RowLay["bug"][number],
  t: number,
  k: number,
) => {
  const a = b.a + t * b.sp * (1 + k * 4);
  return {
    a,
    x: lay.cluster + b.dx + Math.cos(a) * b.r,
    z: lay.z + b.dz + Math.sin(a * 1.3) * b.r,
  };
};

function drawRowBugs(
  { K, P }: PatchContext,
  r: number,
  S: RowState,
  lay: RowLay,
  t: number,
) {
  const { bugs } = P;
  const hunt = K.hunt?.row === r ? K.hunt.H : null;
  if (hunt && !hunt.seated)
    seatBugs(
      hunt,
      lay.bug.slice(0, hunt.n).map((b) => crawlAt(lay, b, t, 0)),
    );
  for (let i = 0, bi = r * BUGS; i < BUGS; i++, bi++) {
    if (hunt) {
      const h = hunt.bugs[i],
        flat =
          h && h.st === DEAD ? clamp(1 - (hunt.time - h.at) / 0.35, 0, 1) : 1;
      if (!h || (h.st === DEAD && flat <= 0)) {
        hideAt(bugs, bi);
        continue;
      }
      const k = HUNT_SCALE,
        squashed = h.st === DEAD;
      if (h.st === HID) {
        // under a leaf: a back end peeks out of its near rim, twitching (the leaf wiggles too: flip it)
        e.set(0, PI + Math.sin(t * 9 + i) * 0.4, 0);
        bugs.setMatrixAt(
          bi,
          m4.compose(
            p.set(h.x + ((i % 3) - 1) * 0.14, 0.4, h.z + 0.38),
            q.setFromEuler(e),
            sc.set(0.09 * k, 0.06 * k, 0.12 * k),
          ),
        );
        continue;
      }
      e.set(0, PI / 2 - h.h, 0);
      bugs.setMatrixAt(
        bi,
        m4.compose(
          p.set(h.x, squashed ? 0.36 : 0.42, h.z),
          q.setFromEuler(e),
          squashed
            ? sc.set(0.16 * k, 0.015, 0.2 * k)
            : sc.set(0.11 * k, 0.07 * k, (h.st === FLEE ? 0.17 : 0.15) * k),
        ),
      );
      continue;
    }
    if (i >= S.bugs) {
      hideAt(bugs, bi);
      continue;
    }
    const bb = lay.bug[i];
    if (!bb) {
      hideAt(bugs, bi);
      continue;
    }
    const { a, x, z } = crawlAt(lay, bb, t, S.squishT);
    e.set(0, -a, 0);
    bugs.setMatrixAt(
      bi,
      m4.compose(
        p.set(x, 0.42 + S.squishT * 0.3 * Math.abs(Math.sin(a * 3)), z),
        q.setFromEuler(e),
        sc.set(0.11, 0.07, 0.15),
      ),
    );
  }
}

/** Every frame: bugs crawl in their cluster, and jump while a row's squish decays. */
export function animateBugs(ctx: PatchContext, dt: number, t: number) {
  const { K, P, L, rows } = ctx;
  for (let r = 0; r < N; r++) {
    const S = rows[r],
      lay = L[r];
    if (!S || !lay) continue;
    if (S.squishT > 0) S.squishT = Math.max(0, S.squishT - dt * 3);
    drawRowBugs(ctx, r, S, lay, t);
  }
  P.bugs.instanceMatrix.needsUpdate = true;
  P.bugs.visible = rows.some((S) => S.bugs > 0) || !!K.hunt;
}
