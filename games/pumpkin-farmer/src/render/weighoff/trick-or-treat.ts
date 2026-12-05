import * as THREE from "three";
import {
  PI,
  clamp,
  lerp,
  PM,
  prepGeo,
  mergeGeometries,
  CYL,
  ICO0,
  ICO1,
  CONE,
  pool,
  hideAt,
  dummy,
} from "../kit.js";
import type { WeighoffCtx, Part } from "./context.js";
import { PORCH } from "./constants.js";

const GHOST_TYPES = ["raccoon", "possum", "owl"];
const GHOST_SCALE = 1.3; // kids in sheets, a little larger than life so they read on a phone
const WALK_SECONDS = 4;
const TREAT_LINGER = 1.2;
const LANE_Z = -4.4;

type Stage = "away" | "walk" | "wait" | "leave" | "gone";
interface Group {
  type: string;
  g: number;
  n: number;
  state: Stage;
  t: number;
  x: number;
  z: number;
  hop: number;
  treated: boolean;
}

/** A sheet with eyes, ears and a tail, tinted by what is under it; the candy pumpkin hangs from its hand. */
function ghostGeo(type: string, candyGeo: THREE.BufferGeometry) {
  const geos: THREE.BufferGeometry[] = [],
    m = new THREE.Matrix4(),
    cl = (h: number) => new THREE.Color(h);
  const part = (
    geo: THREE.BufferGeometry,
    color: number,
    at: [number, number, number],
    scale: [number, number, number],
    euler: [number, number, number] = [0, 0, 0],
  ) =>
    geos.push(
      prepGeo(
        geo,
        m.compose(
          new THREE.Vector3(...at),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)),
          new THREE.Vector3(...scale),
        ),
        cl(color),
      ),
    );
  const pts = Array.from({ length: 12 }, (_, i) => {
    const k = i / 11;
    return new THREE.Vector2(
      0.36 * Math.sqrt(Math.max(1e-4, 1 - k ** 2.4)) +
        0.02 * Math.sin(k * 9) * (1 - k),
      0.95 * k,
    );
  });
  const sheet = new THREE.LatheGeometry(pts, 12);
  geos.push(prepGeo(sheet, m.identity(), cl(0xf3efe6)));
  for (const sx of [-1, 1])
    part(ICO0, 0x1d1a18, [sx * 0.1, 0.72, 0.27], [0.05, 0.06, 0.03]);
  const ear: [THREE.BufferGeometry, number, [number, number, number]] =
    type === "owl"
      ? [CONE, 0x7d6a58, [0.04, 0.12, 0.04]]
      : type === "raccoon"
        ? [CONE, 0x8f8b86, [0.07, 0.13, 0.05]]
        : [ICO1, 0xe9c4c6, [0.08, 0.08, 0.03]];
  for (const sx of [-1, 1])
    part(ear[0], ear[1], [sx * 0.15, 0.97, 0], ear[2], [0, 0, sx * -0.35]);
  if (type === "possum")
    part(CYL, 0xe9a3a7, [0, 0.12, -0.38], [0.025, 0.3, 0.025], [1.2, 0, 0]);
  if (type === "raccoon")
    for (let i = 0; i < 3; i++)
      part(
        CYL,
        i % 2 ? 0x2f2b29 : 0xa29d96,
        [0, 0.15 + i * 0.08, -0.36 - i * 0.04],
        [0.06, 0.07, 0.06],
        [0.9, 0, 0],
      );
  part(candyGeo, 0xe0843a, [0.3, 0.2, 0.12], [0.13, 0.13, 0.13]);
  const g = mergeGeometries(geos);
  geos.forEach((x) => x.dispose());
  sheet.dispose();
  if (!g) throw new Error("weighoff: ghost geometry merge failed");
  return g;
}

/** Halloween: trick-or-treaters in sheets walk up the barn path, wait by the porch for candy, hop, and wander back into the fog. */
export function createTrickOrTreat({ root, K, fruitGeo }: WeighoffCtx) {
  // the sheets glow a little so the kids read against the night
  const ghostMat = PM(0xffffff, {
    vertexColors: true,
    emissive: 0x6b675e,
    emissiveIntensity: 0.6,
  });
  const ghosts = GHOST_TYPES.map((tp) => {
    const im = pool(ghostGeo(tp, fruitGeo), ghostMat, 3, true, root);
    im.visible = false;
    return im;
  });
  const groups: Group[] = GHOST_TYPES.map((type, g) => ({
    type,
    g,
    n: 2 + (g % 2),
    state: "away",
    t: 0,
    x: -14,
    z: -4.6,
    hop: 0,
    treated: false,
  }));
  let treatsT = 0;
  const hitId = (gr: Group) => `treat${gr.g}`;

  function advance(gr: Group, live: boolean, dt: number) {
    if (!live) {
      gr.state = "away";
      gr.t = 0;
    } else if (gr.state === "away" && treatsT > 0.6 + gr.g * 4.5) {
      gr.state = "walk";
      gr.t = 0;
      gr.treated = false;
    }
    gr.t += dt;
    gr.hop = Math.max(0, gr.hop - dt * 1.6);
    const door = {
        x: PORCH.x - 1.6 + gr.g * 0.75,
        z: PORCH.z + 1.6 + gr.g * 0.35,
      },
      lane = { x: -14 + gr.g * 0.5, z: LANE_Z };
    const along = clamp(gr.t / WALK_SECONDS, 0, 1);
    if (gr.state === "walk") {
      gr.x = lerp(lane.x, door.x, along);
      gr.z = lerp(lane.z, door.z, along);
      if (along >= 1) {
        gr.state = "wait";
        gr.t = 0;
      }
    } else if (gr.state === "leave") {
      gr.x = lerp(door.x, lane.x - 1.5, along);
      gr.z = lerp(door.z, lane.z - 0.4, along);
      if (along >= 1) gr.state = "gone";
    } else if (gr.state === "wait" && gr.treated && gr.t > TREAT_LINGER) {
      gr.state = "leave";
      gr.t = 0;
    }
  }

  function place(
    gr: Group,
    im: THREE.InstancedMesh,
    visible: boolean,
    t: number,
  ) {
    const waiting = gr.state === "wait";
    for (let i = 0; i < 3; i++) {
      if (!visible || i >= gr.n) {
        hideAt(im, i);
        continue;
      }
      const bob =
        Math.abs(Math.sin((t + i * 0.37) * (waiting ? 3 : 9))) *
          (waiting ? 0.04 : 0.08) +
        gr.hop * Math.abs(Math.sin((gr.hop + i * 0.2) * 9)) * 0.35;
      const h =
        gr.state === "leave"
          ? PI * 0.9
          : waiting
            ? Math.atan2(PORCH.x - gr.x, PORCH.z - gr.z)
            : 0.2 + PI;
      dummy.position.set(gr.x + (i - 1) * 0.5, bob, gr.z + (i % 2) * 0.4);
      dummy.rotation.set(0, h, 0);
      dummy.scale.setScalar(GHOST_SCALE);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  /** A group waiting for candy is tappable; one leaving or gone is not. */
  function syncHit(gr: Group, visible: boolean) {
    if (visible && gr.state !== "leave")
      K.hit.add(
        {
          kind: "treat",
          id: hitId(gr),
          circle: [gr.x, gr.z + 0.2, 1.15],
          y: [0, 1.5],
        },
        5,
      );
    else K.hit.remove(hitId(gr), "treat");
  }

  return {
    sync(live: boolean, dt: number, t: number) {
      treatsT += dt;
      for (const gr of groups) {
        advance(gr, live, dt);
        const im = ghosts[gr.g];
        if (!im) continue;
        const visible =
          gr.state === "walk" || gr.state === "wait" || gr.state === "leave";
        im.visible = visible;
        place(gr, im, visible, t);
        syncHit(gr, visible);
      }
    },
    /** The first group sets out `at` seconds from now (negative: after the camera has pulled back). */
    restart(at: number) {
      treatsT = at;
    },
    /** The player handed candy to a group waiting by the porch. */
    treat(group: number) {
      const gr = groups[group];
      if (!gr || gr.state !== "wait") return;
      gr.treated = true;
      gr.t = 0;
      gr.hop = 1;
      K.fx.pop(gr.x, 0.9, gr.z, 0xf2c14e, 7);
      K.fx.sparkle(gr.x, 1.1, gr.z, 4);
    },
    hide() {
      for (const im of ghosts) im.visible = false;
      for (const gr of groups) K.hit.remove(hitId(gr), "treat");
    },
  } satisfies Part;
}
