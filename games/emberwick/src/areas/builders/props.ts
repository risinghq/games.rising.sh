// ---- props ----------------------------------------------------------------------------------------------------------------
import { PI, rnd, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { box, cyl, pumpkin, sph } from "../../core/geometry/primitives.js";
import { colCirc } from "../../core/physics.js";
import { WOOD } from "../../props/context.js";
import { bench, chair, stool, table } from "../../props/furniture.js";
import {
  banner,
  barrel,
  chest,
  crate,
  sack,
} from "../../props/interior-fixtures.js";
import { plantPot } from "../../props/lights-plants.js";
import {
  anvil,
  armorStand,
  cauldron,
  grindstone,
  hayBale,
  lectern,
  telescope,
  weaponRack,
} from "../../props/specialty-fixtures.js";
import {
  cart,
  gravestone,
  jackOLantern,
  noticeBoard,
  scarecrow,
  signpost,
  woodpile,
} from "../../props/outdoor.js";
import type {
  EditorHandle,
  EditorKind,
  EditorPoint,
  EditorResolved,
} from "../types.js";
import { AP } from "../catalogue/prop-specs.js";
import { akind } from "../catalogue/kind.js";
import { fmtc, hexc } from "../catalogue/colors.js";
import { inF, q2 } from "../catalogue/ground.js";
import { readSpot } from "../catalogue/readable.js";

export function rectWorld(
  o: EditorResolved,
  w: number,
  d: number,
): EditorPoint[] {
  const c = Math.cos(o.ry),
    s = Math.sin(o.ry);
  const corners: EditorPoint[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  return corners.map(([a, b]): EditorPoint => {
    const lx = (a * w) / 2,
      lz = (b * d) / 2;
    return [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
  });
}
const simple = (
  name: string,
  label: string,
  desc: string,
  r: number,
  fn: (o: EditorResolved, h: EditorHandle) => void,
  extra: Partial<EditorKind> = {},
) =>
  akind(name, {
    cat: "Props",
    icon: name,
    label,
    desc,
    r,
    lift: true,
    sticky: true,
    build(h: EditorHandle, o: EditorResolved) {
      inF(o, () => fn(o, h));
    },
    ...extra,
  });
simple(
  "barrel",
  "Barrel",
  "A wooden barrel, standing or on its side.",
  0.4,
  (o: EditorResolved) =>
    barrel(0, 0, {
      lying: o.P.pose! === "lying",
      top: o.P.top! === "apples" ? "apples" : null,
    }),
  {
    props: {
      pose: AP.en("standing", ["standing", "lying"], { bare: true }),
      top: AP.en("none", ["none", "apples"], { label: "filled with" }),
    },
  },
);
simple(
  "crate",
  "Crate",
  "A wooden crate, empty or full of apples or cabbages.",
  0.4,
  (o: EditorResolved) =>
    crate(0, 0, 0, o.P.size as number, {
      fill: o.P.fill! === "empty" ? undefined : o.P.fill!,
    }),
  {
    props: {
      size: AP.num(0.6, 0.3, 1.4, 0.05),
      fill: AP.en("empty", ["empty", "apples", "cabbage"]),
    },
  },
);
simple(
  "sack",
  "Sack",
  "A sack of flour or grain.",
  0.3,
  (o: EditorResolved) => sack(0, 0, 0, hexc(o.P.color!)),
  { props: { color: AP.col("#c8b48a") } },
);
simple(
  "chest",
  "Chest",
  "A sturdy chest with iron bands.",
  0.5,
  (o: EditorResolved) => chest(0, 0, 0, hexc(o.P.color!)),
  { props: { color: AP.col(fmtc(WOOD.red)) } },
);
simple(
  "bench",
  "Bench",
  "A plank bench.",
  0.8,
  (o: EditorResolved) =>
    bench(0, 0, 0, o.P.length!, { back: o.P.back! === "yes" }),
  {
    props: {
      length: AP.num(1.6, 0.8, 4, 0.1),
      back: AP.en("no", ["no", "yes"], { label: "backrest" }),
    },
  },
);
simple(
  "table",
  "Table",
  "A table, with or without a cloth.",
  0.8,
  (o: EditorResolved) => {
    const size = o.P.size as EditorPoint;
    table(0, 0, 0, size[0], size[1], {
      cloth: o.P.cloth! ? hexc(o.P.cloth!) : undefined,
    });
  },
  {
    props: {
      size: AP.size([1.6, 0.9], [0.6, 0.5], [4, 2]),
      cloth: AP.col(null, { none: true }),
    },
  },
);
simple("chair", "Chair", "A wooden chair.", 0.3, () => chair(0, 0, 0));
simple("stool", "Stool", "A three-legged stool.", 0.25, () => stool(0, 0));
simple("haybale", "Hay bale", "A bale of hay.", 0.6, () => hayBale(0, 0, 0));
simple("woodpile", "Woodpile", "Split logs stacked for winter.", 1.0, () =>
  woodpile(0, 0, 0),
);
simple("cart", "Cart", "A hay cart with a couple of pumpkins.", 1.2, () =>
  cart(0, 0, 0),
);
simple("scarecrow", "Scarecrow", "He is doing his best.", 0.5, () =>
  scarecrow(0, 0, 0),
);
simple(
  "pumpkin",
  "Pumpkin",
  "A pumpkin. Scale it up for a prize-winner.",
  0.3,
  (o: EditorResolved) => {
    const r = 0.22 * o.s;
    pumpkin(0, 0, 0, r);
    colCirc(0, 0, r * 1.05, 0, r * 1.6);
  },
  { scale: AP.num(1, 0.4, 4, 0.1) },
);
simple(
  "jackolantern",
  "Jack-o’-lantern",
  "A carved pumpkin that glows after dark.",
  0.3,
  (o: EditorResolved) => {
    jackOLantern(0, 0, q2(0.24 * o.s), 0);
    colCirc(0, 0, 0.26 * o.s, 0, 0.4 * o.s);
  },
  { scale: AP.num(1, 0.5, 3, 0.1), icon: "pumpkin" },
);
simple("plantpot", "Plant pot", "A pot of greenery.", 0.25, () =>
  plantPot(0, 0),
);
simple("anvil", "Anvil", "An anvil on a stump.", 0.4, () => anvil(0, 0, 0));
simple("grindstone", "Grindstone", "A grindstone in a wooden frame.", 0.4, () =>
  grindstone(0, 0, 0),
);
simple(
  "cauldron",
  "Cauldron",
  "A bubbling cauldron over a little fire.",
  0.5,
  (o: EditorResolved) => cauldron(0, 0, { c: hexc(o.P.brew!) }),
  { props: { brew: AP.col("#3cc85a") } },
);
simple(
  "gravestone",
  "Gravestone",
  "A weathered headstone.",
  0.4,
  (o: EditorResolved) =>
    gravestone(0, 0, 0, ["round", "cross", "slab"].indexOf(o.P.style!)),
  { props: { style: AP.en("round", ["round", "cross", "slab"]) } },
);
simple(
  "noticeboard",
  "Notice board",
  "A board of pinned notices. Give it text and it can be read.",
  0.9,
  () => noticeBoard(0, 0, 0),
  {
    named: true,
    props: { text: AP.lines() },
    after(h: EditorHandle, o: EditorResolved) {
      readSpot(h, o, "Read", "the notices", o.P.text!);
    },
  },
);
simple(
  "signpost",
  "Signpost",
  "A post with pointing arms. Give it text and it can be read.",
  0.3,
  (o: EditorResolved) =>
    signpost(
      0,
      0,
      0,
      [[0], [0, PI], [0, PI / 2, PI], [0, PI / 2, PI, -PI / 2]][o.P.arms! - 1]!,
    ),
  {
    named: true,
    props: { arms: AP.int(2, 1, 4), text: AP.lines() },
    after(h: EditorHandle, o: EditorResolved) {
      readSpot(h, o, "Read", "the signpost", o.P.text!);
    },
  },
);
simple(
  "sign",
  "Sign",
  "A painted board on a post, with words on it.",
  0.3,
  () => {
    cyl(0, 0, 0, 0.06, 0.07, 1.35, 6, WOOD.dark, PAT.BARK);
    box(0, 0.85, 0.07, 0.95, 0.52, 0.06, WOOD.light, PAT.PLANK);
    box(0, 0.88, 0.105, 0.82, 0.4, 0.01, 0x3a2a1a, PAT.NOISE);
    for (let i = 0; i < 3; i++)
      box(
        rnd(-0.18, 0.18),
        0.95 + i * 0.1,
        0.112,
        q2(rnd(0.2, 0.5)),
        0.035,
        0.005,
        0xe8c27a,
        0,
        { em: -0.8 },
      );
    colCirc(0, 0, 0.12, 0, 1.4);
  },
  {
    named: true,
    props: { text: AP.lines() },
    icon: "sign",
    after(h: EditorHandle, o: EditorResolved) {
      readSpot(h, o, "Read", "the sign", o.P.text!);
    },
  },
);
simple("weaponrack", "Weapon rack", "Swords and spears on a rack.", 0.9, () =>
  weaponRack(0, 0, 0),
);
simple("armorstand", "Armour stand", "A suit of armour on a stand.", 0.4, () =>
  armorStand(0, 0, 0),
);
simple("telescope", "Telescope", "A brass telescope on a tripod.", 0.5, () =>
  telescope(0, 0, 0),
);
simple("lectern", "Lectern", "A reading stand.", 0.35, () => lectern(0, 0, 0));
simple(
  "standingstone",
  "Standing stone",
  "A tall old stone.",
  0.6,
  (o: EditorResolved) => {
    const s = o.s;
    sph(0, 1.05 * s, 0, q2(0.6 * s), vary(0x8a857c, 0.08), PAT.STONE, {
      det: 1,
      jit: 0.22,
      sy: 2.0,
      sx: 0.8,
      sz: 0.55,
    });
    colCirc(0, 0, 0.42 * s, -0.5, 2.3 * s);
  },
  { scale: AP.num(1, 0.4, 4, 0.1) },
);
simple(
  "banner",
  "Banner",
  "A cloth banner on a pole.",
  0.3,
  (o: EditorResolved) => {
    cyl(0, 0, 0, 0.05, 0.06, 2.9, 6, WOOD.dark, PAT.BARK);
    box(0, 2.7, 0.06, 0.95, 0.05, 0.05, WOOD.dark);
    banner(0, 1.25, 0.06, 0, 0.75, 1.45, hexc(o.P.color!));
    colCirc(0, 0, 0.1, 0, 2.9);
  },
  { props: { color: AP.col("#2e4a7a") }, icon: "flag" },
);
