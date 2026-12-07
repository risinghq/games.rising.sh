// ---- reading the text: lines into areas and objects ---------------------------------------------------
import type {
  EditorKind,
  EditorLineTokens,
  EditorObject,
  EditorParseError,
  EditorParseResult,
  EditorParsedArea,
  EditorToken,
} from "../../types.js";
import { AK, AKA } from "../../catalogue/kinds.js";
import { atokenize } from "./tokenize.js";
import { didYouMean } from "./suggest.js";
import { readHeader, readProps } from "./props.js";

const KIND_REQUIRED_MESSAGE =
  "Each line starts with what it is, like tree or house.";
const MIN_POINTS_IN_LINE = 2;

// One pass over the text: the area being filled and the object that indented lines continue.
type ParseState = {
  area: EditorParsedArea;
  areas: EditorParsedArea[];
  current: EditorObject | null;
  report: EditorParseError;
};

function newParseState(): ParseState {
  const first: EditorParsedArea = { hdr: null, objs: [], errs: [], line0: 0 };
  const state: ParseState = {
    area: first,
    areas: [first],
    current: null,
    // an error (not a warning) on a line means the object it belongs to is not built
    report: (line, c0, c1, msg, warn) => {
      state.area.errs.push({ line, c0, c1, msg, warn: !!warn });
      if (!warn && state.current) state.current.bad = true;
    },
  };
  return state;
}

function reportTokenizerError(
  state: ParseState,
  line: number,
  err: EditorLineTokens["err"],
) {
  if (err) state.report(line, err.c0, err.c1, err.msg);
}

// A second area line starts a new area.
function readAreaLine(state: ParseState, toks: EditorToken[], line: number) {
  if (state.area.hdr) {
    state.area = { hdr: null, objs: [], errs: [], line0: line };
    state.areas.push(state.area);
  }
  state.area.hdr = readHeader(toks, line, state.report);
  state.area.hdr.line = line;
}

function kindNamed(word: string): EditorKind | undefined {
  const alias = AKA[word];
  return AK[word] || (alias ? AK[alias] : undefined);
}

function newObject(
  kind: EditorKind,
  word: string,
  line: number,
  comment: EditorLineTokens["comment"],
): EditorObject {
  const obj: EditorObject = {
    kind: kind.name,
    variant: null,
    name: "",
    p: {},
    line0: line,
    line1: line,
    comment: comment ? comment.text : "",
  };
  // "orchard" is a grove, "cottage" a house
  if (AKA[word] && kind.variants && kind.variants.includes(word))
    obj.variant = word;
  return obj;
}

function readObjectLine(
  state: ParseState,
  toks: EditorToken[],
  line: number,
  comment: EditorLineTokens["comment"],
  err: EditorLineTokens["err"],
) {
  const head = toks[0] as EditorToken & { t: "word" };
  const kind = kindNamed(head.v);
  if (!kind) {
    const unknown = `I don’t know “${head.raw}”.`;
    state.report(
      line,
      head.c0,
      head.c1,
      unknown + didYouMean(head.v, [...Object.keys(AK), "area"]),
    );
    return;
  }
  const obj = newObject(kind, head.v, line, comment);
  state.current = obj;
  if (err) obj.bad = true;
  readProps(obj, toks, 1, line, state.report);
  delete obj._named;
  if (kind.variants && !obj.variant) obj.variant = kind.def;
  if (
    kind.multi &&
    (!obj.p.points || obj.p.points.length < MIN_POINTS_IN_LINE)
  ) {
    const message = `A ${kind.label.toLowerCase()} needs at least two points, like points 0,0 6,2`;
    state.report(line, head.c0, head.c1, message);
    return;
  }
  if (!kind.multi && !obj.p.at) obj.p.at = [0, 0];
  state.area.objs.push(obj);
}

function readTextLine(state: ParseState, raw: string, line: number) {
  const { toks, comment, err } = atokenize(raw);
  const indented = /^[ \t]/.test(raw);
  if (!toks.length) {
    // blank lines end an object; so does a comment that is not indented under one
    if (!indented || !state.current || !raw.trim()) state.current = null;
    return;
  }
  if (indented && state.current) {
    reportTokenizerError(state, line, err);
    readProps(state.current, toks, 0, line, state.report);
    state.current.line1 = line;
    return;
  }
  state.current = null;
  reportTokenizerError(state, line, err);
  const head = toks[0]!;
  if (head.t !== "word") {
    state.report(line, head.c0, head.c1, KIND_REQUIRED_MESSAGE);
  } else if (head.v === "area") {
    readAreaLine(state, toks, line);
  } else {
    readObjectLine(state, toks, line, comment, err);
  }
}

// text → { hdr, objs: [{ kind, variant, name, p, line0, line1, comment }], errs: [{ line, c0, c1, msg, warn }], more: [further areas] }
export function aparse(text: string): EditorParseResult {
  const state = newParseState();
  String(text)
    .split("\n")
    .forEach((raw, line) => readTextLine(state, raw, line));
  // a line with a mistake in it isn't built until it's put right
  for (const area of state.areas)
    area.objs = area.objs.filter((obj: EditorObject) => !obj.bad);
  const [first, ...more] = state.areas;
  return { ...first!, more };
}
