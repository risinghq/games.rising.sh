import Phaser from "phaser";
import { LANES, SURFACE_OFFSET, HEIGHT, WIDTH } from "../run";
import {
  cutOut,
  framed,
  newCanvas,
  sideFalloff,
  texture,
  topLit,
  withShadow,
  type Grade,
} from "./compositing";
import { DEPTH, LANE, laneDepth } from "./layout";

export interface Lane {
  // Water line the duck sits in; anything below it is hidden by the strip.
  surface: number;
  scale: number;
  dir: 1 | -1;
  speed: number;
  depth: number;
}

export interface Stage {
  lanes: Lane[];
  update(dt: number): void;
}

const GRADES = {
  backdrop: { sat: 0.3, light: [0.4, 0.42, 0.62] },
  cloud: { sat: 0.2, light: [0.8, 0.76, 0.82] },
  tree: { sat: 0.4, light: [0.38, 0.5, 0.56] },
  lane0: { sat: 0.4, light: [0.46, 0.56, 0.52] },
  lane1: { sat: 0.32, light: [0.36, 0.5, 0.58] },
  lane2: { sat: 0.36, light: [0.42, 0.58, 0.66] },
  counter: { sat: 0.75, light: [0.72, 0.56, 0.46] },
  curtain: { sat: 1, light: [0.56, 0.13, 0.2] },
} satisfies Record<string, Grade>;

// One strip per lane in LANES, in the same order.
const STRIPS: { frame: string; scale: number; grade: Grade }[] = [
  { frame: "grass1.png", scale: 0.72, grade: GRADES.lane0 },
  { frame: "water1.png", scale: 0.88, grade: GRADES.lane1 },
  { frame: "water2.png", scale: 1.04, grade: GRADES.lane2 },
];

const TREES: [string, number, number][] = [
  ["tree_oak.png", 150, 0.9],
  ["tree_pine.png", 330, 0.8],
  ["tree_oak.png", 900, 0.75],
  ["tree_pine.png", 1080, 0.95],
  ["tree_pine.png", 620, 0.7],
];

// The back wall: striped backdrop, the lamp's pool of light, painted trees and
// their shadows, darkening towards the edges. Static, so it is one image.
function backdrop(scene: Phaser.Scene): HTMLCanvasElement {
  const [canvas, ctx] = newCanvas(WIDTH, HEIGHT);
  ctx.drawImage(
    framed(scene, "bg_blue.png", GRADES.backdrop, WIDTH, HEIGHT),
    0,
    0,
  );
  topLit(ctx, 0.35, 0);
  const pool = ctx.createRadialGradient(WIDTH / 2, 120, 0, WIDTH / 2, 120, 700);
  pool.addColorStop(0, "rgba(255,206,140,0.42)");
  pool.addColorStop(0.45, "rgba(255,190,120,0.14)");
  pool.addColorStop(1, "rgba(255,190,120,0)");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
  for (const [frameName, x, s] of TREES) {
    const tree = framed(scene, frameName, GRADES.tree);
    const w = tree.width * s;
    const h = tree.height * s;
    withShadow(ctx, 0.6, () => ctx.drawImage(tree, x - w / 2, 360 - h, w, h));
  }
  sideFalloff(ctx, 0);
  return canvas;
}

// The fairground booth at dusk: backdrop, painted clouds and trees, three lanes,
// counter, curtains and a string of bulbs.
export function buildStage(scene: Phaser.Scene): Stage {
  scene.add
    .image(
      0,
      0,
      texture(scene, "stage-backdrop", () => backdrop(scene)),
    )
    .setOrigin(0)
    .setDepth(DEPTH.backdrop);

  const cloudKeys = ["cloud1.png", "cloud2.png"].map((name) =>
    texture(
      scene,
      `stage-${name}`,
      () => cutOut(scene, name, GRADES.cloud, 0.6).canvas,
    ),
  );
  const clouds = (
    [
      [0, 200, 150, 1],
      [1, 720, 110, 1],
      [0, 1100, 190, 0.8],
    ] as const
  ).map(([k, x, y, s]) =>
    scene.add.image(x, y, cloudKeys[k]!).setScale(s).setDepth(DEPTH.clouds),
  );

  // Strips are one tile wider on each side so they can sway without showing an
  // edge. The texture carries the strip's shadow onto the ducks behind it.
  const strips: { strip: Phaser.GameObjects.Image; x: number }[] = [];
  const lanes: Lane[] = STRIPS.map((s, k) => {
    const { top, dir, speed } = LANES[k]!;
    const tile = scene.textures.getFrame("stall", s.frame).cutWidth;
    const x = -tile + k * 40 - 40;
    const key = texture(scene, `stage-lane${k}`, () => {
      const { canvas, ctx } = cutOut(
        scene,
        s.frame,
        s.grade,
        1,
        WIDTH + 2 * tile,
      );
      topLit(ctx, 0, 0.4);
      sideFalloff(ctx, x);
      return canvas;
    });
    const base = laneDepth(k);
    const strip = scene.add
      .image(x, top, key)
      .setOrigin(0)
      .setDepth(base + LANE.strip);
    strips.push({ strip, x });
    return {
      surface: top + SURFACE_OFFSET,
      scale: s.scale,
      dir,
      speed,
      depth: base,
    };
  });

  const counterKey = texture(scene, "stage-counter", () => {
    const [canvas, ctx] = newCanvas(WIDTH, 80);
    ctx.drawImage(
      framed(scene, "bg_wood.png", GRADES.counter, WIDTH, 80),
      0,
      0,
    );
    topLit(ctx, 0, 0.5);
    sideFalloff(ctx, 0);
    // The lamp catches the counter's front lip.
    ctx.fillStyle = "rgba(255,217,160,0.55)";
    ctx.fillRect(0, 0, WIDTH, 4);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 4, WIDTH, 10);
    return canvas;
  });
  scene.add.image(0, 640, counterKey).setOrigin(0).setDepth(DEPTH.counter);

  const valanceKey = texture(scene, "stage-valance", () => {
    const { canvas, ctx } = cutOut(
      scene,
      "curtain_straight.png",
      GRADES.curtain,
      0.8,
      WIDTH,
    );
    topLit(ctx, 0.3, 0);
    return canvas;
  });
  scene.add.image(0, 0, valanceKey).setOrigin(0).setDepth(DEPTH.curtains);
  // The left curtain's shadow falls on the stage. The right one's would fall
  // off screen, so it is drawn without one.
  const curtainKey = (shadow: boolean) =>
    texture(scene, `stage-curtain${shadow ? "-shadow" : ""}`, () => {
      const { canvas, ctx } = cutOut(
        scene,
        "curtain.png",
        GRADES.curtain,
        shadow ? 0.8 : 0,
      );
      topLit(ctx, 0, 0.45);
      return canvas;
    });
  scene.add
    .image(0, 40, curtainKey(true))
    .setOrigin(0)
    .setDepth(DEPTH.curtains);
  scene.add
    .image(WIDTH, 40, curtainKey(false))
    .setOrigin(1, 0)
    .setFlipX(true)
    .setDepth(DEPTH.curtains);

  const bulbs = stringOfBulbs(scene);

  let time = 0;
  return {
    lanes,
    update(dt) {
      time += dt;
      strips.forEach(({ strip, x }, k) => {
        if (k > 0) strip.x = x + Math.sin(time * (0.9 + k * 0.3)) * 14;
      });
      for (const cloud of clouds) {
        cloud.x += dt * 8;
        if (cloud.x > WIDTH + 100) cloud.x = -100;
      }
      bulbs.forEach((bulb, i) =>
        bulb.setAlpha(0.75 + 0.25 * Math.sin(time * 2.2 + i * 1.7)),
      );
    },
  };
}

// Warm bulbs hang along the valance's scalloped hem; they are the lamp.
function stringOfBulbs(scene: Phaser.Scene): Phaser.GameObjects.Image[] {
  const glowKey = texture(scene, "stage-bulb", () => {
    const [canvas, ctx] = newCanvas(64, 64);
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,230,170,0.9)");
    glow.addColorStop(0.25, "rgba(255,200,120,0.45)");
    glow.addColorStop(1, "rgba(255,180,100,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    return canvas;
  });
  const glows: Phaser.GameObjects.Image[] = [];
  const count = 15;
  for (let i = 0; i < count; i++) {
    const x = 150 + (i * (WIDTH - 300)) / (count - 1);
    const y = 74;
    glows.push(
      scene.add
        .image(x, y, glowKey)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.bulbs),
    );
    scene.add
      .circle(x, y, 5, 0xfff1c9)
      .setStrokeStyle(2, 0x3a2410)
      .setDepth(DEPTH.bulbs);
  }
  return glows;
}
