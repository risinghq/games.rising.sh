// ---- fire & light: lamp post, torch, candles and the bare light -----------------------------------
import { rnd } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { cyl, lathe } from "../../../core/geometry/primitives.js";
import { colCirc } from "../../../core/physics.js";
import { MET, WOOD, candle, fire, light } from "../../../props/context.js";
import { lampPost } from "../../../props/specialty_fixtures.js";
import { EditorHandle, EditorResolved } from "../../types.js";
import { AP } from "../../catalogue/prop_specs.js";
import { akind } from "../../catalogue/kind.js";
import { hexc } from "../../catalogue/colors.js";
import { inF, q2 } from "../../catalogue/ground.js";

const LAMPPOST_INTENSITY = 7,
  TORCH_INTENSITY = 3.5,
  TORCH_RANGE = 6,
  TORCH_FLAME_HEIGHT = 1.55,
  TORCH_FLAME_SIZE = 0.3,
  CANDLES_GOLDEN_ANGLE = 2.4,
  CANDLES_FIRST_RING = 0.08,
  CANDLES_RING_STEP = 0.07,
  AREA_CANDLES_HEIGHT = [0.08, 0.26],
  CANDLES_GLOW_COLOR = 0xffb35a,
  LIGHT_FLICKER = 0.08,
  LIGHT_GLOW_ON = 0.8;

const TORCH_CUP_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.09, 0.02],
  [0.13, 0.16],
  [0.001, 0.1],
];

akind("lamppost", {
  cat: "Fire & light",
  icon: "lamp",
  label: "Lamp post",
  desc: "A lantern on a post that lights itself at dusk.",
  r: 0.3,
  sticky: true,
  build(h: EditorHandle, o: EditorResolved) {
    inF(o, () => lampPost(0, 0, { int: LAMPPOST_INTENSITY }));
  },
});

akind("torch", {
  cat: "Fire & light",
  icon: "torch",
  desc: "A burning torch on a post, day and night.",
  r: 0.2,
  sticky: true,
  lift: true,
  build(h: EditorHandle, o: EditorResolved) {
    inF(o, () => {
      cyl(0, 0, 0, 0.05, 0.07, 1.5, 6, WOOD.dark, PAT.BARK);
      lathe(0, 1.45, 0, TORCH_CUP_PROFILE, 8, MET.iron, PAT.METAL);
      fire(0, TORCH_FLAME_HEIGHT, 0, TORCH_FLAME_SIZE, {
        int: TORCH_INTENSITY,
        range: TORCH_RANGE,
      });
      colCirc(0, 0, 0.1, 0, 1.6);
    });
  },
});

// Candles spiral out from the centre one by one, each at a random height.
function candleCluster(count: number) {
  for (let i = 0; i < count; i++) {
    const a = i * CANDLES_GOLDEN_ANGLE,
      d = i === 0 ? 0 : CANDLES_FIRST_RING + Math.sqrt(i) * CANDLES_RING_STEP;
    candle(Math.cos(a) * d, 0, Math.sin(a) * d, {
      h: q2(rnd(AREA_CANDLES_HEIGHT[0], AREA_CANDLES_HEIGHT[1])),
      holder: false,
    });
  }
  light(0, 0.4, 0, {
    color: CANDLES_GLOW_COLOR,
    int: 1.8,
    range: 4.5,
    glow: 0.5,
    flick: 0.25,
  });
}

akind("candles", {
  cat: "Fire & light",
  icon: "candle",
  desc: "A cluster of candles.",
  r: 0.3,
  sticky: true,
  lift: true,
  rot: false,
  props: { count: AP.int(5, 1, 12) },
  build(h: EditorHandle, o: EditorResolved) {
    inF(o, () => candleCluster(o.P.count!));
  },
});

akind("light", {
  cat: "Fire & light",
  icon: "light",
  desc: "A light with nothing to see: a glow to set the mood.",
  r: 0.4,
  rot: false,
  lift: false,
  props: {
    color: AP.col("#ffb060"),
    strength: AP.num(6, 0.5, 20, 0.5),
    range: AP.num(8, 2, 30, 0.5),
    height: AP.num(1.5, 0, 12, 0.1),
    when: AP.en("always", ["always", "night"]),
    glow: AP.en("yes", ["yes", "no"], { label: "glow" }),
  },
  build(h: EditorHandle, o: EditorResolved) {
    inF(o, () =>
      light(0, o.P.height!, 0, {
        color: hexc(o.P.color!),
        int: o.P.strength!,
        range: o.P.range!,
        glow: o.P.glow! === "yes" ? LIGHT_GLOW_ON : 0,
        night: o.P.when! === "night" ? 1 : 0,
        flick: LIGHT_FLICKER,
        prio: 1,
      }),
    );
  },
});
