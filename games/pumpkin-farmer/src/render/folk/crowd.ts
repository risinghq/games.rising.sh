// Families are drawn with merged, posed geometry per species (adult and kid: 20 InstancedMeshes),
// with the walk bob and waddle in the instance matrix and blob shadows instead of shadow casting.
// Possum adults carry their two joeys baked in (design §7: joeys ride on mom's back); sea otters their pup on the chest.
import * as THREE from "three";
import { PI, VC } from "../kit.js";
import { fogPatch } from "../fog.js";
import type { Kit } from "../types.js";
import { makeFolk } from "./biped.js";
import { addJoeys, addPup } from "./riders.js";
import { merged } from "./skinning.js";
import { SPECIES_KEYS, speciesOf } from "./species/index.js";

const crowdGeoCache = new Map<string, THREE.BufferGeometry>();
export function crowdGeometry(species: string, kid = false, coat = 0) {
  const k = species + (coat ? `#${coat}` : "") + (kid ? ":kid" : "");
  const cached = crowdGeoCache.get(k);
  if (cached) return cached;
  const rig = makeFolk(species, { kid, coat });
  if (species === "possum" && !kid) addJoeys(rig);
  if (species === "otter" && !kid) addPup(rig);
  rig.animate(0, 0, { look: 0 });
  rig.root.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [],
    v = new THREE.Vector3();
  rig.root.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    o.skeleton.update();
    const src = o.geometry,
      n = src.attributes.position.count,
      pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, v);
      v.applyMatrix4(o.matrixWorld);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", src.attributes.color.clone());
    g.setAttribute("uv", src.attributes.uv.clone());
    g.computeVertexNormals();
    geos.push(g);
  });
  const geo = merged(geos);
  geo.userData.shared = true;
  rig.dispose();
  crowdGeoCache.set(k, geo);
  return geo;
}
/** What a crowd member may override: her coat, her height, her size, a bounce, her waddle, and whether she casts a blob. */
export interface CrowdOpts {
  coat?: number;
  scale?: number;
  y?: number;
  hop?: boolean;
  noBlob?: boolean;
  waddle?: number;
}
export function createCrowd(K: Kit, { adults = 24, kids = 48 } = {}) {
  const group = new THREE.Group();
  group.name = "crowd";
  K.scene.add(group);
  const meshes: Record<string, THREE.InstancedMesh> = {},
    counts = new Map<string, number>();
  for (const sp of SPECIES_KEYS)
    for (let coat = 0; coat < (speciesOf(sp)?.coats?.length || 1); coat++)
      for (const kid of [false, true]) {
        const key = sp + (coat ? `#${coat}` : "") + (kid ? ":kid" : ""),
          im = new THREE.InstancedMesh(
            crowdGeometry(sp, kid, coat),
            VC,
            kid ? kids : adults,
          );
        im.castShadow = false;
        im.receiveShadow = true;
        im.frustumCulled = false;
        im.count = 0;
        im.visible = false;
        meshes[key] = im;
        counts.set(key, 0);
        group.add(im);
      }
  const blobGeo = new THREE.CircleGeometry(1, 12).rotateX(-PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({
    color: 0x2a2620,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  blobMat.onBeforeCompile = fogPatch; // Marlene's fog, not three's first-person depth fog (which washes them out from above)
  const blobs = new THREE.InstancedMesh(blobGeo, blobMat, adults + kids * 2);
  blobs.frustumCulled = false;
  blobs.count = 0;
  blobs.renderOrder = 1;
  group.add(blobs);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(1, 1, 1);
  let nb = 0;
  return {
    group,
    meshes,
    begin() {
      for (const k of counts.keys()) counts.set(k, 0);
      nb = 0;
    },
    // one family member. heading: radians (0 faces +z). phase: pi a step, advancing with the distance walked (the bob
    // and the side-to-side waddle keep time with the ground); with opts.hop each pi is a bounce instead. speed (u/s) sizes
    // the bob, so a figure standing still is still. A seal flumps instead (a hunch, then a lunge: pitch and stretch);
    // opts.coat picks her coat, opts.y sets the height outright (swimming), opts.noBlob drops the shadow.
    put(
      species: string,
      kid: boolean,
      x: number,
      z: number,
      heading = 0,
      phase = 0,
      speed = 0,
      opts: CrowdOpts = {},
    ) {
      const key =
          species + (opts.coat ? `#${opts.coat}` : "") + (kid ? ":kid" : ""),
        im = meshes[key],
        n = counts.get(key) ?? 0;
      if (!im || n >= im.instanceMatrix.count) return;
      const m = Math.min(1, speed * 2),
        b = Math.abs(Math.sin(phase)),
        k = opts.scale ?? 1,
        ground = K.world.heightAt(x, z);
      const sp = speciesOf(species),
        flump = sp?.flump;
      counts.set(key, n + 1);
      if (flump) {
        const sw = Math.sin(phase) * m,
          lunge = Math.max(0, sw),
          hunch = Math.max(0, -sw);
        const y = opts.y ?? ground + lunge * 0.06 + (opts.hop ? b * 0.1 : 0);
        e.set(-lunge * 0.14 + hunch * 0.05, heading, 0, "YXZ");
        im.setMatrixAt(
          n,
          m4.compose(
            p.set(x, y, z),
            q.setFromEuler(e),
            s.set(
              k,
              k * (1 + hunch * 0.1),
              k * (1 - hunch * 0.1 + lunge * 0.04),
            ),
          ),
        );
      } else {
        const y =
          opts.y ??
          ground + (opts.hop ? b * 0.18 : b * (kid ? 0.08 : 0.06) * m);
        e.set(
          0,
          heading,
          Math.sin(phase) *
            (opts.waddle ?? sp?.waddle ?? 0.05) *
            m *
            (opts.hop ? 0.4 : 1),
          "YXZ",
        );
        im.setMatrixAt(
          n,
          m4.compose(p.set(x, y, z), q.setFromEuler(e), s.setScalar(k)),
        );
      }
      if (!opts.noBlob && nb < blobs.instanceMatrix.count) {
        const w = kid ? 0.26 : 0.42,
          back = flump ? (kid ? 0.25 : 0.45) : 0; // a seal's shadow is long, under her body
        e.set(0, heading, 0);
        blobs.setMatrixAt(
          nb++,
          m4.compose(
            p.set(
              x - Math.sin(heading) * back,
              ground + 0.03,
              z - Math.cos(heading) * back,
            ),
            q.setFromEuler(e),
            s.set(w, 1, flump ? w * 2 : w),
          ),
        );
      }
      s.set(1, 1, 1);
    },
    end() {
      for (const [k, im] of Object.entries(meshes)) {
        const n = counts.get(k) ?? 0;
        im.count = n;
        im.visible = n > 0;
        im.instanceMatrix.needsUpdate = true;
      }
      blobs.count = nb;
      blobs.visible = nb > 0;
      blobs.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      K.scene.remove(group);
      blobGeo.dispose();
      blobMat.dispose();
      for (const im of Object.values(meshes)) im.dispose();
    },
  };
}
