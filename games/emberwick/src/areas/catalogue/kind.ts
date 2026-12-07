// ---- defining an area kind ----------------------------------------------------------------------
import { entriesOf } from "../../core/shared.js";
import type { EditorKind, EditorPropSpec } from "../types.js";
import { AP, DEFAULT_NUMBER_STEP } from "./prop-specs.js";
import { AK } from "./kinds.js";

const ROTATION_RANGE_DEGREES = 720;
const ROTATION_STEP_DEGREES = 15;
const LIFT_RANGE = { min: -2, max: 12 };
const DEFAULT_KIND_COLLISION_RADIUS = 0.6;

// A fresh object per kind: `props` and the rest are filled in by the kind itself.
function defaultKind(name: string): EditorKind {
  return {
    name,
    label: name.charAt(0).toUpperCase() + name.slice(1),
    desc: "",
    cat: "Props",
    icon: "prop",
    variants: null,
    def: null,
    named: false,
    rot: true,
    scale: null,
    lift: false,
    sticky: false,
    multi: false,
    r: DEFAULT_KIND_COLLISION_RADIUS,
    props: {},
    order: 1,
    ground: null,
    build: null,
    clearGrass: 0,
  } as EditorKind;
}

const isTextBlock = (spec: EditorPropSpec) =>
  spec.t === "lines" || spec.t === "script";

// Every key the kind understands, in the order the text writes them.
function listKindKeys(K: EditorKind): void {
  K.keys = {};
  K.korder = [];
  const add = (key: string, spec: EditorPropSpec) => {
    K.keys[key] = spec;
    K.korder.push(key);
  };
  if (!K.multi) add("at", { t: "xy" });
  if (K.rot) {
    add(
      "rot",
      AP.num(
        0,
        -ROTATION_RANGE_DEGREES,
        ROTATION_RANGE_DEGREES,
        ROTATION_STEP_DEGREES,
        {
          unit: "°",
        },
      ),
    );
  }
  if (K.scale) add("scale", K.scale);
  if (K.lift)
    add(
      "y",
      AP.num(0, LIFT_RANGE.min, LIFT_RANGE.max, DEFAULT_NUMBER_STEP, {
        label: "lift",
      }),
    );
  for (const [key, spec] of entriesOf(K.props))
    if (!isTextBlock(spec)) add(key, spec);
  if (K.multi) add("points", { t: "points" });
  for (const [key, spec] of entriesOf(K.props))
    if (isTextBlock(spec)) add(key, spec);
}

// Words that mean themselves: lit, unlit, thatch... An enum value used on its own names its key,
// unless two keys share the value, or it is already a key or a variant.
function listBareWords(K: EditorKind): void {
  const AMBIGUOUS = "?";
  const keyOfValue: Record<string, string> = {};
  for (const [key, spec] of entriesOf(K.props)) {
    if (spec.t !== "enum" || !spec.opts) continue;
    for (const value of spec.opts)
      keyOfValue[value] = keyOfValue[value] ? AMBIGUOUS : key;
  }
  K.bare = {};
  for (const [value, key] of entriesOf(keyOfValue)) {
    const taken = value in K.keys || (K.variants || []).includes(value);
    if (key !== AMBIGUOUS && !taken) K.bare[value] = key;
  }
}

// Other spellings of a key that the text accepts.
function listKeyAliases(K: EditorKind): void {
  K.alias = {
    rotation: "rot",
    turn: "rot",
    angle: "rot",
    size: "size",
    colour: "color",
    height: K.props.height ? "height" : "y",
    lift: "y",
    points: "points",
    pts: "points",
  };
  for (const key of Object.keys(K.props)) {
    if (key.endsWith("color")) K.alias[key.replace("color", "colour")] = key;
  }
  const colourMeansWalls = K.props.wall && !K.props.color;
  if (colourMeansWalls) K.alias.color = K.alias.colour = "wall";
  if (K.props.title) K.alias.subtitle = "title"; // the panel calls it that
}

// say and reply both write into the one `talk` script.
function addTalkKeys(K: EditorKind): void {
  if (!K.props.talk) return;
  K.keys.say = { t: "script", role: "say", prop: "talk" };
  K.keys.reply = { t: "script", role: "reply", prop: "talk" };
}

export function akind(
  name: string,
  overrides: Partial<EditorKind>,
): EditorKind {
  const K = Object.assign(defaultKind(name), overrides) as EditorKind;
  listKindKeys(K);
  listBareWords(K);
  listKeyAliases(K);
  addTalkKeys(K);
  K.words = [
    ...Object.keys(K.keys),
    ...Object.keys(K.bare),
    ...(K.variants || []),
  ];
  AK[name] = K;
  return K;
}
