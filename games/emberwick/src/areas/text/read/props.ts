// ---- reading the text: the settings on an object line, and the area line ----------------------------
import { clamp } from "@/core/shared.js";
import type {
  EditorHeader,
  EditorKind,
  EditorObject,
  EditorParseError,
  EditorToken,
} from "../../types.js";
import { registeredKind } from "../../catalogue/kinds.js";
import { didYouMean } from "./suggest.js";
import type { ValueSite } from "./values.js";
import { readValue } from "./values.js";

const STRAY_COLOR_MESSAGE =
  "A colour on its own — which part is it for? (like color #b83a30)";
const STRAY_NUMBER_MESSAGE =
  "A number on its own — what is it for? (like at 4, 2 or scale 1.5)";
const DEFAULT_AREA_NAME = "Unnamed place";
const DEFAULT_AREA_RADIUS = 24;
const AREA_RADIUS_RANGE = { min: 4, max: 120 };
const AREA_LINE_WORDS = ["at", "radius", "title"];

// What a quoted string on an object line is: the object's name, once, and nothing else.
function readStringToken(
  obj: EditorObject,
  kind: EditorKind,
  token: EditorToken,
  line: number,
  report: EditorParseError,
) {
  if (kind.named && !obj._named) {
    obj.name = token.v as string;
    obj._named = 1;
    return;
  }
  const message = kind.named
    ? 'This already has a name. Words in quotes need a word in front, like say "…"'
    : `A ${kind.label.toLowerCase()} doesn’t take a name.`;
  report(line, token.c0, token.c1, message);
}

// The setting a word names, through the kind's aliases.
function settingKey(kind: EditorKind, word: string): string {
  const alias = kind.alias[word];
  return alias && kind.keys[alias] ? alias : word;
}

// Reads one word-led item of an object line from token `i`; returns the next token to read.
function readWordItem(
  obj: EditorObject,
  kind: EditorKind,
  toks: EditorToken[],
  i: number,
  line: number,
  report: EditorParseError,
): number {
  const token = toks[i] as EditorToken & { t: "word" };
  const word = token.v;
  if (kind.variants && kind.variants.includes(word)) {
    obj.variant = word;
    return i + 1;
  }
  const key = settingKey(kind, word);
  const spec = kind.keys[key];
  // a word that is both a setting and one of its own values ("lit") stands for the value when no value follows
  const next = toks[i + 1];
  const nextWord = next?.t === "word" ? next.v : "";
  if (
    spec &&
    spec.t === "enum" &&
    spec.opts!.includes(word) &&
    !spec.opts!.includes(nextWord)
  ) {
    obj.p[key] = word;
    return i + 1;
  }
  if (spec) {
    const site: ValueSite = {
      obj,
      key: spec.t === "script" ? word : key,
      spec,
      toks,
      line,
      report,
      keyToken: token,
    };
    return readValue(site, i + 1);
  }
  if (kind.bare[word]) {
    obj.p[kind.bare[word]] = word;
    return i + 1;
  }
  const unknown = `A ${kind.label.toLowerCase()} doesn’t know “${token.raw}”.`;
  report(line, token.c0, token.c1, unknown + didYouMean(word, kind.words));
  return i + 1;
}

export function readProps(
  obj: EditorObject,
  toks: EditorToken[],
  start: number,
  line: number,
  report: EditorParseError,
): void {
  const kind = registeredKind(obj.kind);
  let i = start;
  while (i < toks.length) {
    const token = toks[i]!;
    if (token.t === "str") {
      readStringToken(obj, kind, token, line, report);
      i++;
    } else if (token.t === "word") {
      i = readWordItem(obj, kind, toks, i, line, report);
    } else {
      report(
        line,
        token.c0,
        token.c1,
        token.t === "col" ? STRAY_COLOR_MESSAGE : STRAY_NUMBER_MESSAGE,
      );
      i++;
    }
  }
}

export function readHeader(
  toks: EditorToken[],
  line: number,
  report: EditorParseError,
): EditorHeader {
  const header: EditorHeader = {
    name: DEFAULT_AREA_NAME,
    x: 0,
    z: 0,
    r: DEFAULT_AREA_RADIUS,
    title: "",
  };
  let i = 1;
  while (i < toks.length) {
    const token = toks[i]!;
    const first = toks[i + 1];
    const second = toks[i + 2];
    const isWord = (...words: string[]) =>
      token.t === "word" && words.includes(token.v);
    if (token.t === "str" && i === 1) {
      header.name = token.v;
      i++;
    } else if (isWord("at") && first?.t === "num" && second?.t === "num") {
      header.x = first.v;
      header.z = second.v;
      i += 3;
    } else if (isWord("radius", "size") && first?.t === "num") {
      header.r = clamp(first.v, AREA_RADIUS_RANGE.min, AREA_RADIUS_RANGE.max);
      i += 2;
    } else if (isWord("title", "subtitle") && first?.t === "str") {
      header.title = first.v;
      i += 2;
    } else {
      const hint =
        token.t === "str"
          ? "An area’s name comes straight after the word area."
          : `An area line knows: a "name", at x, z, radius and title.` +
            (token.t === "word" ? didYouMean(token.v, AREA_LINE_WORDS) : "");
      report(line, token.c0, token.c1, hint);
      i++;
    }
  }
  return header;
}
