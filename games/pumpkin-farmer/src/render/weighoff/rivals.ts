import * as THREE from "three";
import { lerp, damp, C, PM, pool, hideAt, dummy } from "../kit.js";
import { makeTownsfolk, makeFolk } from "../folk/index.js";
import type { Folk } from "../folk/index.js";
import type { WeighoffStep } from "../../sim/state.js";
import type { State } from "../../sim/types.js";
import type { WeighoffCtx, Part } from "./context.js";
import { createPlacards } from "./placards.js";
import { createGag } from "./gag.js";
import {
  GROWER_BY_KEY,
  PALLET,
  RIVAL_LOOK_BY_KEY,
  SC,
  SHAPES,
  SHAPES_BY_KEY,
  TOP,
  YAW,
  sizeOf,
} from "./constants.js";

const SLOTS = 9;

/** The other growers' side of the field: pallets, their giants and placards, the raccoons' disguise, each grower by their pallet. */
export function createRivals(ctx: WeighoffCtx) {
  const { root, fruitGeo, stemGeo } = ctx;
  const pallets = pool(
    new THREE.BoxGeometry(1.9, 0.18, 1.9).translate(0, 0.09, 0),
    C(0x9b7a52),
    SLOTS,
    true,
    root,
  );
  const fruitPool = pool(
    fruitGeo,
    PM(0xffffff, { roughness: 0.7 }),
    SLOTS,
    true,
    root,
  );
  const stemPool = pool(stemGeo, C(0x6e6a3e), SLOTS, true, root);
  const posts = pool(
    new THREE.BoxGeometry(0.07, 1.0, 0.07).translate(0, 0.5, 0),
    C(0x7d6a58),
    SLOTS,
    true,
    root,
  );
  const placards = createPlacards(ctx),
    gag = createGag(ctx);
  const growers = new Map<string, Folk>();
  const rivalPos = new Map<string, { x: number; z: number; y: number }>();
  let field = "";

  function grower(id: string) {
    const had = growers.get(id);
    if (had) return had;
    const rig =
      id === "raccoons"
        ? makeFolk("raccoon", { kid: true })
        : makeTownsfolk(GROWER_BY_KEY[id] ?? "possum");
    root.add(rig.root);
    growers.set(id, rig);
    return rig;
  }

  function sync(
    wo: State["weighoff"],
    st: WeighoffStep,
    day: boolean,
    dt: number,
    t: number,
    stepT: number,
  ) {
    const entries = wo.entries || [];
    const fieldKey = `${wo.year}|${entries.map((e) => e.id).join(",")}`;
    if (fieldKey !== field) {
      field = fieldKey;
      placards.build(entries);
      if (entries.find((e) => e.id === "raccoons")?.gag)
        gag.build(Math.min(wo.year, 4));
      else gag.hide();
    }
    for (const im of [pallets, fruitPool, stemPool, posts]) im.visible = day;
    placards.show(day);
    const onScale = st.k === "weigh" ? st.id : null;
    let n = 0;
    for (const e of entries) {
      const p = PALLET(e.pallet),
        want =
          e.id === onScale
            ? { x: SC.x, z: SC.z, y: TOP }
            : { x: p.x, z: p.z, y: 0.18 };
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, 0.1, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pallets.setMatrixAt(e.pallet, dummy.matrix);
      dummy.position.set(p.x + 1.05, 0, p.z + 1.0);
      dummy.updateMatrix();
      posts.setMatrixAt(e.pallet, dummy.matrix);
      if (e.you) continue;
      const cur = rivalPos.get(e.id) || { ...want };
      const k = damp(dt, 3.2);
      cur.x = lerp(cur.x, want.x, k);
      cur.z = lerp(cur.z, want.z, k);
      cur.y = lerp(cur.y, want.y, k);
      rivalPos.set(e.id, cur);
      const raise = Math.min(
        0.6,
        Math.hypot(cur.x - want.x, cur.z - want.z) * 0.2,
      );
      const disguise = gag.group;
      if (e.gag && disguise) {
        disguise.visible = day;
        disguise.position.set(cur.x, cur.y + raise, cur.z);
        disguise.rotation.y = YAW;
        hideAt(fruitPool, n);
        hideAt(stemPool, n);
      } else {
        const [hex, shape] = RIVAL_LOOK_BY_KEY[e.id] ?? [0xe39a52, "round"],
          [sxz, sy] = SHAPES_BY_KEY[shape] ?? SHAPES.round,
          sz = sizeOf(e.est || e.sortEst);
        dummy.position.set(cur.x, cur.y + raise, cur.z);
        dummy.rotation.set(0, YAW + 0.4, 0);
        dummy.scale.set(sz * sxz, sz * sy, sz * sxz);
        dummy.updateMatrix();
        fruitPool.setMatrixAt(n, dummy.matrix);
        fruitPool.setColorAt(n, new THREE.Color(hex));
        dummy.position.y =
          cur.y + raise + fruitGeo.userData.top * sz * sy + 0.02;
        dummy.scale.setScalar(0.42 * Math.max(0.7, sz));
        dummy.updateMatrix();
        stemPool.setMatrixAt(n, dummy.matrix);
      }
      n++;
      // the grower stands by the pallet; cheers when their giant is on the scale
      const rig = grower(e.id);
      rig.root.visible =
        day && !(st.k === "pretty" && st.judges.includes(e.id));
      rig.root.position.set(p.x - 0.95, 0, p.z + 1.25);
      rig.root.rotation.y = YAW;
      rig.animate(
        dt,
        0,
        e.id === onScale
          ? { cheer: stepT > 3 && !e.dq, hop: stepT > 3 && !e.dq }
          : { look: Math.sin(t * 0.5 + e.pallet) * 0.4 },
      );
    }
    for (let i = n; i < SLOTS; i++) {
      hideAt(fruitPool, i);
      hideAt(stemPool, i);
    }
    for (let i = entries.length; i < SLOTS; i++) {
      hideAt(pallets, i);
      hideAt(posts, i);
    }
    for (const [id, rig] of growers)
      if (!entries.some((e) => e.id === id && !e.you)) rig.root.visible = false;
    for (const im of [pallets, fruitPool, stemPool, posts]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  return {
    sync,
    /** A new day: the rivals' giants start on their pallets again. */
    resetPositions() {
      rivalPos.clear();
    },
    /** Forgets the field, so the next sync redraws placards and the disguise. */
    forgetField() {
      field = "";
    },
    hide() {
      for (const im of [pallets, fruitPool, stemPool, posts])
        im.visible = false;
      placards.show(false);
      gag.hide();
      for (const rig of growers.values()) rig.root.visible = false;
    },
    dispose() {
      for (const rig of growers.values()) rig.dispose();
    },
  } satisfies Part;
}
