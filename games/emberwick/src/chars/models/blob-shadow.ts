// ---- the soft shadow under every character -----------------------------------------------------
import * as THREE from "three";
import { PI } from "../../core/shared.js";

const BLOB_RADIUS = 0.5;
const BLOB_SEGMENTS = 20;
const BLOB_TEXTURE_SIZE = 64;
const BLOB_CENTRE_OPACITY = 0.55;
const BLOB_MID_OPACITY = 0.25;
const BLOB_MID_STOP = 0.6;
const BLOB_POLYGON_OFFSET = -2;
const BLOB_LIFT = 0.02;
const BLOB_RENDER_ORDER = 2;
// The shadow is a little wider than the torso: scale = torso width * factor + margin.
const BLOB_TORSO_FACTOR = 2.4;
const BLOB_MARGIN = 0.2;

export const BLOB_GEO: THREE.CircleGeometry = new THREE.CircleGeometry(
  BLOB_RADIUS,
  BLOB_SEGMENTS,
).rotateX(-PI / 2);

function makeBlobTexture(): THREE.CanvasTexture {
  const size = BLOB_TEXTURE_SIZE;
  const centre = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(
    centre,
    centre,
    0,
    centre,
    centre,
    centre,
  );
  gradient.addColorStop(0, `rgba(0,0,0,${BLOB_CENTRE_OPACITY})`);
  gradient.addColorStop(BLOB_MID_STOP, `rgba(0,0,0,${BLOB_MID_OPACITY})`);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export const blobMat: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: BLOB_POLYGON_OFFSET,
});

// Draws the shadow's texture. It needs a canvas, so the game boot calls it.
export function paintBlobShadow(): void {
  blobMat.map = makeBlobTexture();
  blobMat.needsUpdate = true;
}

export function makeBlobShadow(torsoWidth: number): THREE.Mesh {
  const blob = new THREE.Mesh(BLOB_GEO, blobMat);
  blob.scale.setScalar(torsoWidth * BLOB_TORSO_FACTOR + BLOB_MARGIN);
  blob.position.y = BLOB_LIFT;
  blob.renderOrder = BLOB_RENDER_ORDER;
  return blob;
}
