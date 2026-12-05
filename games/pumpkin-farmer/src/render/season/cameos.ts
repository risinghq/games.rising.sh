// The people and creatures who turn up for one event or one job: the lost joey peeking from a hideout, the proposal's
// fox couple, Gran out on Route 46 directing traffic, and Dez (at the till or in the hay fort) and Howie (waving cars
// in), built when first hired.
import { PLACES } from "../../sim/layout.js";
import { makeTownsfolk } from "../folk/index.js";
import type { Folk } from "../folk/index.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";

type Crowd = ReturnType<Kit["folk"]["createCrowd"]>;
type Hire = "dez" | "howie";
const HIRES: Hire[] = ["dez", "howie"];

export function createCameos(K: Kit, crowd: Crowd) {
  const hires: Partial<Record<Hire, Folk>> = {};
  const hireRig = (who: Hire) =>
    (hires[who] ||= (() => {
      const r = makeTownsfolk(who);
      K.scene.add(r.root);
      return r;
    })());
  let granHeld = false,
    waveT = 0;

  function drawVisitors(s: State) {
    const t = K.t();
    const j = s.events.active.find((a) => a.id === "lost_joey");
    if (j && j.x != null && j.z != null)
      crowd.put("possum", true, j.x, j.z, Math.sin(t * 2) * 0.6, t * 4, 0.3, {
        hop: Math.sin(t * 3) > 0.6,
      });
    const pr = s.events.active.find((a) => a.id === "proposal");
    if (pr && pr.x != null && pr.z != null) {
      crowd.put("fox", false, pr.x - 0.4, pr.z, Math.PI / 2, 0, 0);
      crowd.put("fox", false, pr.x + 0.4, pr.z, -Math.PI / 2, 0, 0, {
        scale: 0.86,
      });
    }
  }

  function setGran(on: boolean) {
    granHeld = on;
    K.cast.hold("gran", on);
  }

  function drawGran(s: State, dt: number) {
    const se = s.season;
    if (se.gran.direct !== granHeld) {
      setGran(se.gran.direct);
      const g = K.cast.gran;
      if (g) {
        const p = granHeld ? { x: -17.3, z: -3.0 } : PLACES.gran;
        K.fx.dust(g.root.position.x, g.root.position.z);
        g.root.position.set(p.x, 0, p.z);
        K.fx.dust(p.x, p.z);
      }
    }
    if (granHeld && (waveT -= dt) <= 0) {
      waveT = 2.4;
      K.cast.fx?.({ type: "cast", who: "gran", act: "wave", secs: 1.4 });
      if (K.cast.gran) K.cast.gran.root.rotation.y = -Math.PI / 2;
    }
  }

  function drawHires(s: State, dt: number) {
    const se = s.season;
    for (const who of HIRES) {
      if (s.hires?.[who] !== s.clock.year) {
        const h = hires[who];
        if (h) h.root.visible = false;
        continue;
      }
      const r = hireRig(who);
      r.root.visible = true;
      const p =
        who === "dez"
          ? se.dez.away
            ? { x: PLACES.hayfort.x + 0.6, z: PLACES.hayfort.z + 0.9 }
            : { x: -4.15, z: -7.5 }
          : { x: -16.6, z: -2.95 };
      r.root.position.set(p.x, 0, p.z);
      r.root.rotation.y = who === "dez" ? 0.3 : -Math.PI / 2;
      r.animate(
        dt,
        0,
        who === "howie"
          ? { wave: se.road.q > 0 }
          : { nod: se.queue.length > 0 },
      );
    }
  }

  return {
    draw(s: State, dt: number) {
      drawVisitors(s);
      drawGran(s, dt);
      drawHires(s, dt);
    },
    /** The weekend is over: Gran goes back to her post and the hires go home. */
    hide() {
      if (granHeld) setGran(false);
      for (const h of Object.values(hires)) h.root.visible = false;
    },
    dispose() {
      for (const h of Object.values(hires)) h.dispose();
    },
  };
}
