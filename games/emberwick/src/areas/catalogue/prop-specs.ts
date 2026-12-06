// ---- property specs: how an area key is edited and parsed ---------------------------------------
// A spec's `t` is one of num | int | enum | color | text | lines | script | size | points | xy.
import type {
  EditorPoint,
  EditorPropDefault,
  EditorPropSpec,
} from "../types.js";

export const DEFAULT_NUMBER_STEP = 0.1;

export const AP = {
  num: (
    def: number,
    min: number,
    max: number,
    step = DEFAULT_NUMBER_STEP,
    o: Partial<EditorPropSpec> = {},
  ): EditorPropSpec => ({ t: "num", def, min, max, step, ...o }),
  int: (
    def: number,
    min: number,
    max: number,
    o: Partial<EditorPropSpec> = {},
  ): EditorPropSpec => ({ t: "int", def, min, max, step: 1, ...o }),
  en: (
    def: EditorPropDefault,
    opts: string[],
    o: Partial<EditorPropSpec> = {},
  ): EditorPropSpec => ({ t: "enum", def, opts, ...o }),
  col: (
    def: EditorPropDefault,
    o: Partial<EditorPropSpec> = {},
  ): EditorPropSpec => ({
    t: "color",
    def,
    ...o,
  }),
  str: (o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({
    t: "text",
    def: "",
    ...o,
  }),
  lines: (o: Partial<EditorPropSpec> = {}): EditorPropSpec => ({
    t: "lines",
    def: null,
    ...o,
  }),
  size: (
    def: EditorPropDefault,
    min: EditorPoint,
    max: EditorPoint,
    o: Partial<EditorPropSpec> = {},
  ): EditorPropSpec => ({ t: "size", def, min, max, ...o }),
};
