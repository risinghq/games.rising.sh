import * as THREE from "three";
import { PI, M, PM, part, mergeLocal, dummy, ICO0, BOX } from "../kit.js";
import type { Random } from "./types.js";

/** Ten pale ribs of colour, a cosmetic mutation. Merged into one mesh, hidden until the plant has them. */
export function createStripes(body: THREE.Group): THREE.Group {
  const material = PM(0xf3ead6, { roughness: 0.7 });
  const stripes = new THREE.Group();
  body.add(stripes);
  const stripeCount = 10;
  for (let i = 0; i < stripeCount; i++) {
    const startAngle = (i / stripeCount) * PI * 2;
    const geometry = new THREE.SphereGeometry(
      1,
      6,
      10,
      startAngle - 0.06,
      0.12,
      0.15,
      2.6,
    );
    part(
      geometry,
      material,
      [0, 0.66 * 0.85, 0],
      [1.01, 0.66 * 0.97, 1.01],
      [0, 0, 0],
      stripes,
    );
  }
  mergeLocal(stripes);
  stripes.children.forEach((mesh) => (mesh.castShadow = false));
  stripes.visible = false;
  return stripes;
}

/**
 * Small marks scattered on the skin: dark ones (cracks, scratches, a scuff) or pale ones (sunscald).
 * Starts with none showing; the fruit raises `count` as damage accrues.
 */
export function createSkinMarks(
  body: THREE.Group,
  random: Random,
  color: number,
  capacity: number,
  width: number,
  height: number,
): THREE.InstancedMesh {
  const marks = new THREE.InstancedMesh(ICO0, M(color), capacity);
  for (let i = 0; i < capacity; i++) {
    const angle = random.rr(-1.1, 1.1) + (i % 2 ? PI * 0.35 : 0);
    const y = random.rr(0.35, 0.85);
    const radius = Math.sqrt(Math.max(0, 1 - ((y - 0.56) / 0.66) ** 2)) * 0.98;
    dummy.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
    dummy.rotation.set(random.rand(), angle, random.rand());
    dummy.scale.set(width, height, width * 0.6);
    dummy.updateMatrix();
    marks.setMatrixAt(i, dummy.matrix);
  }
  marks.count = 0;
  marks.castShadow = false;
  body.add(marks);
  return marks;
}

/** A point on the fruit's skin with the surface normal there. */
interface SkinPoint {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface Crack {
  crack: THREE.Group;
  material: THREE.MeshStandardMaterial;
  stitches: THREE.Group;
}

/**
 * The crack is drawn on her skin. Each zigzag point is found by casting a ray at the shell (ribs and grooves
 * included) and each segment is laid along the surface between two hits. A treated crack is stitched shut
 * with pale thread.
 */
export function createCrack(
  body: THREE.Group,
  shellGeometry: THREE.BufferGeometry,
  random: Random,
): Crack {
  const material = M(0x2a1a0e, { emissive: 0xff7a3a, emissiveIntensity: 0 });
  const thread = M(0xfff6e0, { emissive: 0xfff1d0, emissiveIntensity: 0.45 });
  const crack = new THREE.Group();
  body.add(crack);
  const stitches = new THREE.Group();
  crack.add(stitches);

  const probe = new THREE.Mesh(shellGeometry);
  probe.scale.set(1, 1, 0.917);
  probe.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();

  /** angle: around her, 0 faces +z. y: height in body space. */
  const skinAt = (angle: number, y: number): SkinPoint | null => {
    origin.set(Math.sin(angle) * 3, y, Math.cos(angle) * 3);
    direction.set(-origin.x, 0, -origin.z).normalize();
    raycaster.set(origin, direction);
    const hit = raycaster.intersectObject(probe)[0];
    const normal = hit?.face?.normal;
    return hit && normal
      ? {
          point: hit.point.clone(),
          normal: normal.clone().divide(probe.scale).normalize(),
        }
      : null;
  };

  // The zigzag in (angle, height), then a midpoint between each pair so every piece hugs the curve.
  const zigzag: [number, number][] = [];
  let angle = -0.9;
  let y = 0.78;
  for (let i = 0; i <= 7; i++) {
    zigzag.push([angle, y]);
    angle += 0.095;
    y -= random.rr(0.03, 0.09) * (i % 2 ? -1 : 1);
  }
  const points: (SkinPoint | null)[] = [];
  zigzag.forEach(([a, h], i) => {
    const previous = zigzag[i - 1];
    if (i && previous)
      points.push(skinAt((a + previous[0]) / 2, (h + previous[1]) / 2));
    points.push(skinAt(a, h));
  });

  const basis = new THREE.Matrix4();
  const tangent = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const euler = new THREE.Euler();
  /** A box laid along the skin from one point to the next. A null length stretches it to the gap. */
  const laySegment = (
    from: SkinPoint,
    to: SkinPoint,
    segmentMaterial: THREE.MeshStandardMaterial,
    length: number | null,
    height: number,
    depth: number,
    lift: number,
    into: THREE.Group,
  ) => {
    tangent.subVectors(to.point, from.point);
    const gap = tangent.length();
    tangent.divideScalar(gap || 1);
    normal.addVectors(from.normal, to.normal).normalize();
    binormal.crossVectors(normal, tangent).normalize();
    normal.crossVectors(tangent, binormal);
    basis.makeBasis(tangent, binormal, normal);
    euler.setFromRotationMatrix(basis);
    const centre = from.point
      .clone()
      .add(to.point)
      .multiplyScalar(0.5)
      .addScaledVector(normal, lift);
    part(
      BOX,
      segmentMaterial,
      [centre.x, centre.y, centre.z],
      [length ?? gap + 0.006, height, depth],
      [euler.x, euler.y, euler.z],
      into,
    );
  };
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    if (from && to)
      laySegment(from, to, material, null, 0.022, 0.03, 0.004, crack);
  }
  for (let i = 2; i < points.length; i += 2) {
    const from = points[i - 2];
    const to = points[i];
    if (from && to)
      laySegment(from, to, thread, 0.022, 0.12, 0.03, 0.012, stitches);
  }
  mergeLocal(stitches);
  mergeLocal(crack);
  crack.traverse((object) => (object.castShadow = false));
  crack.visible = false;
  stitches.visible = false;
  return { crack, material, stitches };
}
