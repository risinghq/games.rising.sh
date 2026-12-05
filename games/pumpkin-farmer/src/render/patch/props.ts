// The patch's props that move every frame: shiny twinkles, honey jars on the hives and a swarm's buzzing knot of bees.
import { hideAt } from "../kit.js";
import { PLACES, SWARM_SPOTS, VINE_SPOTS } from "../../sim/layout.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import { N, JARS, SWARM } from "./constants.js";
import type { PatchContext } from "./context.js";
import { m4, q, p, sc } from "./scratch.js";

/** A ripe shiny in a row twinkles; so does a ripe shiny volunteer pumpkin (glint N). */
export function animateGlints(
  { P, L, rows }: PatchContext,
  s: State | null,
  t: number,
) {
  const { glint } = P;
  for (let r = 0; r < N; r++) {
    const S = rows[r];
    if (!S) continue;
    const slot =
      S.shiny && S.slots ? S.slots.findIndex((sl) => sl.c === 2) : -1;
    const sl = slot >= 0 && S.kind ? L[r]?.[S.kind]?.s[slot] : undefined;
    if (sl) {
      const tw = 0.55 + 0.45 * Math.sin(t * 4 + r * 1.7);
      glint.set(
        r,
        sl.x,
        0.85 + 0.12 * Math.sin(t * 2),
        sl.z,
        0.75 * tw + 0.35,
        0.75 * tw + 0.35,
        0.6 + 0.4 * tw,
        0xfff3c4,
      );
    } else glint.hide(r);
  }
  const vv = s?.patch?.volunteer,
    sp = vv ? own(VINE_SPOTS, vv.spot) : undefined;
  const volunteerShines = !!(vv && sp && vv.shiny && vv.state === "ripe");
  if (vv && sp && volunteerShines) {
    const tw = 0.6 + 0.4 * Math.sin(t * 4);
    glint.set(
      N,
      sp.x + 0.25,
      sp.y + 0.5,
      sp.z + 0.1,
      0.7 * tw + 0.3,
      0.7 * tw + 0.3,
      tw,
      0xfff3c4,
    );
  } else glint.hide(N);
  glint.commit();
  glint.mesh.visible = rows.some((S) => S.shiny) || volunteerShines;
}

/** Honey jars sit on the hives until collected (one per hive first, then a second). */
export function animateJars({ P }: PatchContext, s: State | null, t: number) {
  const { jars } = P;
  const ready = Math.floor(s?.patch?.honeyReady || 0),
    hives = s?.patch?.hives ?? 4,
    shown =
      s?.patch && (s.unlocks?.hives || s.clock.year > 1)
        ? Math.min(JARS, ready, hives * 2)
        : 0;
  for (let j = 0; j < JARS; j++) {
    if (j >= shown) {
      hideAt(jars, j);
      continue;
    }
    const h: readonly [number, number] = PLACES.hives[j % hives] ?? [0, 0],
      two = j >= hives ? 1 : 0;
    jars.setMatrixAt(
      j,
      m4.compose(
        p.set(
          h[0] - 0.18 + two * 0.36,
          1.38 + 0.03 * Math.sin(t * 3 + j),
          h[1],
        ),
        q.identity(),
        sc.set(0.11, 0.2, 0.11),
      ),
    );
  }
  jars.instanceMatrix.needsUpdate = true;
  jars.visible = shown > 0;
}

/** A swarm: a buzzing knot of bees on its landing spot. */
export function animateSwarm({ P }: PatchContext, s: State | null, t: number) {
  const { swarm } = P;
  const sw = s?.events?.active?.find((a) => a.id === "swarm"),
    spot = sw ? own(SWARM_SPOTS, sw.data?.spot ?? "") : undefined;
  for (let i = 0; i < SWARM; i++) {
    if (!spot) {
      hideAt(swarm, i);
      continue;
    }
    const a = i * 2.39 + t * (2 + (i % 5) * 0.7),
      rr = 0.25 + (i % 7) * 0.06,
      y = spot.y + 0.25 + Math.sin(t * 5 + i) * 0.18 + (i % 4) * 0.08;
    swarm.setMatrixAt(
      i,
      m4.compose(
        p.set(spot.x + Math.cos(a) * rr, y, spot.z + Math.sin(a * 1.1) * rr),
        q.identity(),
        sc.setScalar(0.055),
      ),
    );
  }
  swarm.instanceMatrix.needsUpdate = true;
  swarm.visible = !!spot;
}
