import * as THREE from "three";
import { makeCanvas, toTex } from "../textures/canvas.js";
import { texGround } from "../textures/scenery.js";
import type { Tree } from "../types.js";
import type { MoodValues } from "./mood.js";

/** A soft dark disc that grounds the trunk. */
function contactShadowTexture(): THREE.Texture {
  const S = 128;
  const { canvas, g } = makeCanvas(S, S);
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, "rgba(0,0,0,.75)");
  grd.addColorStop(0.45, "rgba(0,0,0,.32)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  return toTex(canvas);
}

/** The plain under the tree, and the shadow blob at its foot. */
export class Ground {
  private readonly material: THREE.MeshStandardMaterial;
  private readonly contactShadow: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const tile = texGround();
    tile.repeat.set(110, 110);
    this.material = new THREE.MeshStandardMaterial({
      map: tile,
      roughness: 1,
      metalness: 0,
    });
    const plain = new THREE.Mesh(
      new THREE.CircleGeometry(620, 72),
      this.material,
    );
    plain.rotation.x = -Math.PI / 2;
    plain.receiveShadow = true;
    scene.add(plain);

    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture(),
        transparent: true,
        depthWrite: false,
        color: 0x000000,
        opacity: 0.5,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.012;
    this.contactShadow.renderOrder = 1;
    scene.add(this.contactShadow);
  }

  tint(m: MoodValues): void {
    this.material.color.copy(m.ground);
  }

  fitToTree(tree: Tree): void {
    const size = tree.crownR * 2.9 + 1.5;
    this.contactShadow.scale.set(size, size, 1);
  }
}
