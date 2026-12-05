import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SUN_DIR } from "../game/three/stage";
import type { Faction, UnitKind } from "../sim/types";
import type { SiteKind } from "../unit-info";
import { Glows } from "./glows";
import { makeModel } from "./make-model";
import { v3, type Model } from "./model";
import { dpr, FADE, GRID, scene, sun } from "./stage";

const buf = new THREE.Vector2();

/** One unit's viewer: its canvas, camera and controls, its model on a pad, and the animation playing. */
export class Viewer {
  readonly group = new THREE.Group();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  readonly controls: OrbitControls;
  readonly glows = new Glows();
  readonly ctx: CanvasRenderingContext2D;
  private model!: Model;
  private anim = "";
  private t = 0;
  private grid = GRID.clone();
  private padR = 1.5;
  visible = false;

  constructor(
    readonly kind: UnitKind | SiteKind,
    readonly canvas: HTMLCanvasElement,
    private ui: HTMLElement,
    private faction: Faction = "blue",
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.group.add(this.glows.group);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      enablePan: false,
      autoRotate: true,
      autoRotateSpeed: 1.6,
    });
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
    this.controls.addEventListener("start", () => this.spin(false));
    this.build();
    this.frame();
    this.renderUi();
  }

  private build(): void {
    if (this.model) {
      this.group.remove(this.model.root);
      this.model.dispose?.();
      this.glows.clear();
    }
    this.model = makeModel(this.kind, this.faction, this.glows);
    this.group.add(this.model.root);
    if (!this.model.anims.includes(this.anim)) this.play(this.model.anims[0]!);
  }

  play(anim: string): void {
    this.anim = anim;
    this.t = 0;
  }

  /** Point the camera at the model from a ¾ front view, its whole height (and its shadow under it) in the frame. */
  private frame(): void {
    this.model.step(this.model.anims[0]!, 0, 0);
    const root = this.model.root;
    root.updateMatrixWorld(true);
    root.traverse(
      (o) =>
        (o as THREE.SkinnedMesh).isSkinnedMesh &&
        (o as THREE.SkinnedMesh).computeBoundingBox(),
    );
    const box = new THREE.Box3().setFromObject(root, true);
    box.expandByPoint(v3.set(box.min.x, 0, box.min.z));
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const r = Math.max(0.45, sphere.radius);
    this.padR = Math.max(
      1.4,
      Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 1.15,
      r * 1.5,
    );
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(this.padR, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: this.grid,
        alphaMap: FADE,
        transparent: true,
        depthWrite: false,
        roughness: 0.95,
      }),
    );
    this.grid.repeat.set(this.padR * 4, this.padR * 4);
    pad.receiveShadow = true;
    pad.renderOrder = -1;
    this.group.add(pad);
    const d =
      (r / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.05;
    this.controls.target.copy(sphere.center);
    this.camera.position
      .copy(sphere.center)
      .addScaledVector(v3.set(0.8, 0.72, -0.9).normalize(), d);
    this.controls.minDistance = d * 0.35;
    this.controls.maxDistance = d * 2.5;
    this.controls.update();
  }

  spin(on: boolean): void {
    this.controls.autoRotate = on;
    this.renderUi();
  }

  private renderUi(): void {
    const b = (label: string, pressed: boolean, act: string, cls = "") =>
      `<button type="button" data-act="${act}" aria-pressed="${pressed}"${cls ? ` class="${cls}"` : ""}>${label}</button>`;
    this.ui.innerHTML =
      this.model.anims.map((a) => b(a, a === this.anim, `anim:${a}`)).join("") +
      `<span class="sep"></span>` +
      (this.model.neutral
        ? ""
        : b("Blue", this.faction === "blue", "faction:blue") +
          b("Red", this.faction === "red", "faction:red", "red") +
          // (the two sides a four-player map adds)
          b("Green", this.faction === "green", "faction:green", "green") +
          b("Purple", this.faction === "purple", "faction:purple", "purple")) +
      b("↻ Spin", this.controls.autoRotate, "spin");
  }

  click(act: string): void {
    const [what, arg] = act.split(":");
    if (what === "anim") this.play(arg!);
    if (what === "faction" && arg !== this.faction) {
      this.faction = arg as Faction;
      this.build();
    }
    if (what === "spin") this.spin(!this.controls.autoRotate);
    this.renderUi();
  }

  draw(r: THREE.WebGLRenderer, dt: number): void {
    this.t += dt;
    const [vx, vz] = this.model.step(this.anim, this.t, dt);
    // the ground goes by under it (two grid squares to a tile)
    this.grid.offset.x = (this.grid.offset.x + vx * dt * 2) % 1;
    this.grid.offset.y = (this.grid.offset.y - vz * dt * 2) % 1;
    this.glows.update(dt);
    this.controls.update(dt);

    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.camera.aspect !== w / h) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const size = r.getDrawingBufferSize(buf);
    if (size.x !== w || size.y !== h) r.setSize(w, h, false);
    // the sun's shadow box over this pad
    const s = sun.shadow.camera;
    const half = this.padR + 0.5;
    if (s.right !== half) {
      s.left = s.bottom = -half;
      s.right = s.top = half;
      s.near = 0.5;
      s.far = 40;
      s.updateProjectionMatrix();
    }
    sun.position.copy(SUN_DIR).multiplyScalar(15);
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
    scene.add(this.group);
    r.render(scene, this.camera);
    scene.remove(this.group);
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(r.domElement, 0, 0, w, h);
  }
}
