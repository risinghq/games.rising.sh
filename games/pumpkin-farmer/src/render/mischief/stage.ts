// The stage: rigs built on first use and kept, and the actors that walk in, stay and walk out (render-only timing).
import * as THREE from "three";
import { lerp, damp } from "../kit.js";
import { makeFolk, makeQuad, addJoeys, addPup } from "../folk/index.js";
import { COATS } from "../../sim/lines-mischief.js";
import type { Pt } from "../../sim/layout.js";
import type { Kit } from "../types.js";
import type { AnimOpts, QuadOpts, Joey } from "../folk/index.js";
import { SPEED, turnTo } from "./motion.js";

const WATER_Y = -0.88; // the sea's surface (world.js)

/** A folk or a quad: the members every rig in this view needs (a quad has no arms). */
export interface Rig {
  root: THREE.Group;
  body: THREE.Object3D;
  head: THREE.Object3D;
  tail: THREE.Object3D;
  legs: readonly THREE.Object3D[];
  arms?: readonly THREE.Object3D[];
  joeys?: Joey[];
  animate(dt: number, speed?: number, o?: AnimOpts & QuadOpts): void;
  trick?(name: string, dur?: number): void;
  dispose(): void;
}
export interface ActorOpts {
  to?: Pt;
  speed?: number;
}
/** A visitor mid-visit: strolling in, posed, or walking out. */
export interface Actor {
  key: string;
  rig: Rig;
  rigKey?: string;
  pos: THREE.Vector3;
  from: Pt;
  spot: { x: number; z: number; day?: number };
  to: Pt;
  flee?: Pt;
  state: "in" | "here" | "out";
  speed: number;
  look: number;
  k: number;
  t: number;
  vel: number;
  tx?: number;
  tz?: number;
  joeys?: Joey[] | null;
  opts: ActorOpts;
}
export type Stage = ReturnType<typeof createStage>;

export function createStage(K: Kit, root: THREE.Group) {
  const ground = (x: number, z: number) => K.world?.heightAt?.(x, z) ?? 0;
  const rigs: Record<string, Rig> = {};
  const actors = new Map<string, Actor>();
  // Parts that dress an actor for its visit hook in here by key (the possum's joeys climb back on as she leaves).
  let lastSig = "";
  const onLeave: Record<string, (a: Actor) => void> = {};
  const stage = {
    root,
    actors,
    ground,
    onLeave,
    /** The sim's day: a visitor who was here before this view saw her is simply there. */
    today: 0,
    rig(key: string): Rig {
      const kept = rigs[key];
      if (kept) return kept;
      const r: Rig = key.startsWith("seal")
        ? makeFolk("seal", {
            coat: Math.max(
              0,
              COATS.findIndex((c) => c === key.split(":")[1]),
            ),
          })
        : key === "otter"
          ? addPup(makeFolk("otter"))
          : key === "possum"
            ? addJoeys(makeFolk("possum"))
            : key === "pamela"
              ? makeQuad("pamela")
              : key === "skunk"
                ? makeFolk("skunk")
                : makeFolk("skunk", { kid: true });
      r.root.visible = false;
      root.add(r.root);
      return (rigs[key] = r);
    },
    /** An actor walks in from `from` to its spot, stays, and walks out to `to` when its visit ends. */
    actor(
      key: string,
      rigKey: string,
      from: Pt,
      spot: { x: number; z: number; day?: number },
      opts: ActorOpts = {},
    ): Actor {
      let a = actors.get(key);
      if (a) {
        a.spot = spot;
        return a;
      }
      const r = stage.rig(rigKey);
      a = {
        key,
        rig: r,
        pos: new THREE.Vector3(from.x, 0, from.z),
        from,
        spot,
        to: opts.to || from,
        state: "in",
        speed: opts.speed || SPEED.walk,
        look: -1,
        k: 0,
        t: 0,
        vel: 0,
        opts,
      };
      if (spot.day != null && spot.day < stage.today) {
        a.pos.set(spot.x, 0, spot.z);
        a.state = "here";
        a.k = 1;
      }
      r.root.visible = true;
      r.root.position.copy(a.pos);
      actors.set(key, a);
      return a;
    },
    leave(key: string) {
      const a = actors.get(key);
      if (!a || a.state === "out") return;
      a.state = "out";
      a.k = 0;
      onLeave[key]?.(a);
    },
    /** Step toward (x, z) at speed; true on arrival. */
    step(a: Actor, x: number, z: number, speed: number, dt: number) {
      a.tx = x;
      a.tz = z; // where she's headed: a ✦ tap brings her straight there
      const dx = x - a.pos.x,
        dz = z - a.pos.z,
        d = Math.hypot(dx, dz);
      if (d < 0.04) {
        a.vel = lerp(a.vel, 0, damp(dt, 10));
        return true;
      }
      const s = Math.min(d, speed * dt);
      a.pos.x += (dx / d) * s;
      a.pos.z += (dz / d) * s;
      a.vel = lerp(a.vel, s / Math.max(dt, 1e-4), damp(dt, 10));
      turnTo(a.rig.root, Math.atan2(dx, dz), damp(dt, 8));
      return false;
    },
    place: (a: Actor, y = 0) =>
      a.rig.root.position.set(a.pos.x, ground(a.pos.x, a.pos.z) + y, a.pos.z),
    /** Afloat: on the sea's surface, or on the sand where the beach rises above it. */
    float: (a: Actor, t: number) =>
      a.rig.root.position.set(
        a.pos.x,
        Math.max(ground(a.pos.x, a.pos.z), WATER_Y) -
          0.06 +
          Math.sin(t * 1.3 + a.pos.x) * 0.04,
        a.pos.z,
      ),
    /** Everyone leaving walks out (running if they fled) and is dropped on arrival. */
    walkOut(dt: number, t: number) {
      for (const [key, a] of actors) {
        if (a.state !== "out") continue;
        const exit = a.flee || a.to,
          done = stage.step(
            a,
            exit.x,
            exit.z,
            a.flee ? SPEED.run : a.speed * 1.2,
            dt,
          );
        const afloat = key === "otter" || key === "courier";
        if (afloat) stage.float(a, t);
        else stage.place(a);
        if (!afloat) {
          a.rig.root.rotation.x = lerp(a.rig.root.rotation.x, 0, damp(dt, 6));
          a.rig.root.rotation.z = lerp(a.rig.root.rotation.z, 0, damp(dt, 6));
        }
        a.rig.animate(dt, a.vel, {});
        if (done) {
          a.rig.root.visible = false;
          actors.delete(key);
          K.hit.remove(`visitor:${key}`, "visitor");
        }
      }
    },
    /** Each visitor here is a tap target; the hitboxes are rebuilt only when someone has moved a tenth of a metre. */
    syncHits() {
      const sig = [...actors.values()]
        .filter((a) => a.state !== "out")
        .map((a) => `${a.key}:${a.pos.x.toFixed(1)},${a.pos.z.toFixed(1)}`)
        .join("|");
      if (sig === lastSig) return;
      lastSig = sig;
      for (const a of actors.values())
        if (a.state !== "out" && a.key !== "courier")
          K.hit.add(
            {
              kind: "visitor",
              id: `visitor:${a.key}`,
              circle: [a.pos.x, a.pos.z, 0.7],
              y: [0, 1.4],
            },
            5,
          );
    },
    dispose() {
      for (const r of Object.values(rigs)) r.dispose();
      for (const a of actors.values())
        K.hit.remove(`visitor:${a.key}`, "visitor");
    },
  };
  return stage;
}
