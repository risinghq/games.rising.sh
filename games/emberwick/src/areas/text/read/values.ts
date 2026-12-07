// ---- reading the text: the value after a setting -----------------------------------------------------
import { clamp } from "@/core/shared.js";
import type {
  EditorObject,
  EditorParseError,
  EditorPoint,
  EditorPropSpec,
  EditorScriptLine,
  EditorToken,
} from "../../types.js";
import { AC_NAMES } from "../../catalogue/colors.js";
import { didYouMean } from "./suggest.js";

const DEGREES_IN_TURN = 360;
const SIZE_WORD = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/;
const SIZE_DEPTH_WORD = /^x\d/;

// Where one setting's value is read: the object being built, the setting, the line's tokens.
export type ValueSite = {
  obj: EditorObject;
  key: string;
  spec: EditorPropSpec;
  toks: EditorToken[];
  line: number;
  report: EditorParseError;
  keyToken: EditorToken;
};

// Reports a problem at the setting's own word; reading resumes at `resumeAt`.
function reject(site: ValueSite, message: string, resumeAt: number): number {
  site.report(site.line, site.keyToken.c0, site.keyToken.c1, message);
  return resumeAt;
}

function numberAt(site: ValueSite, index: number): number | null {
  const token = site.toks[index];
  return token && token.t === "num" ? token.v : null;
}

function wordAt(site: ValueSite, index: number): string {
  const token = site.toks[index];
  return token?.t === "word" ? token.v : "";
}

function readPair(site: ValueSite, i: number): number {
  const east = numberAt(site, i);
  const south = numberAt(site, i + 1);
  if (east === null || south === null) {
    reject(
      site,
      `${site.key} needs two numbers: east and south, like ${site.key} 4, -2`,
      i,
    );
    return east === null ? i : i + 1;
  }
  site.obj.p[site.key] = [east, south];
  return i + 2;
}

// A value outside the setting's range is clamped and warned about, not refused.
function clampToRange(site: ValueSite, value: number, index: number): number {
  const { spec, key } = site;
  const low = spec.min as number;
  const high = spec.max as number;
  if (spec.min !== undefined && (value < low || value > high)) {
    const token = site.toks[index]!;
    site.report(
      site.line,
      token.c0,
      token.c1,
      `${key} goes from ${low} to ${high}.`,
      true,
    );
    value = clamp(value, low, high);
  }
  return spec.t === "int" ? Math.round(value) : value;
}

function readNumber(site: ValueSite, i: number): number {
  const value = numberAt(site, i);
  if (value === null) return reject(site, `${site.key} needs a number.`, i);
  const isTurn = site.key === "rot";
  site.obj.p[site.key] = isTurn
    ? ((value % DEGREES_IN_TURN) + DEGREES_IN_TURN) % DEGREES_IN_TURN
    : clampToRange(site, value, i);
  return i + 1;
}

// "8x6", "8 x 6", "8 x6" and "8 6" all give width 8, depth 6.
function readSizeNumbers(
  site: ValueSite,
  i: number,
): { width: number | null; depth: number | null; next: number } {
  const first = site.toks[i];
  const joined = first && first.t === "word" && SIZE_WORD.exec(first.v);
  if (joined) return { width: +joined[1]!, depth: +joined[2]!, next: i + 1 };
  const width = numberAt(site, i);
  if (width === null) return { width: null, depth: null, next: i };
  let next = i + 1;
  let depth: number | null = null;
  const following = wordAt(site, next);
  if (following === "x") {
    next++;
  } else if (SIZE_DEPTH_WORD.test(following)) {
    depth = +following.slice(1);
    next++;
  }
  if (depth === null) {
    depth = numberAt(site, next);
    if (depth !== null) next++;
  }
  return { width, depth, next };
}

function readSize(site: ValueSite, i: number): number {
  const { key, spec } = site;
  const { width, depth, next } = readSizeNumbers(site, i);
  if (width === null || depth === null || isNaN(depth)) {
    return reject(site, `${key} needs width x depth, like ${key} 8x6`, i);
  }
  const low = spec.min as EditorPoint;
  const high = spec.max as EditorPoint;
  if (width < low[0] || depth < low[1] || width > high[0] || depth > high[1]) {
    const message = `${key} goes from ${low[0]}x${low[1]} to ${high[0]}x${high[1]}.`;
    site.report(
      site.line,
      site.toks[i]!.c0,
      site.toks[next - 1]!.c1,
      message,
      true,
    );
  }
  site.obj.p[key] = [
    clamp(width, low[0], high[0]),
    clamp(depth, low[1], high[1]),
  ];
  return next;
}

function readColor(site: ValueSite, i: number): number {
  const { obj, key, spec } = site;
  const token = site.toks[i];
  if (token && token.t === "col") {
    obj.p[key] = token.v;
    return i + 1;
  }
  if (token && token.t === "word" && AC_NAMES[token.v]) {
    obj.p[key] = AC_NAMES[token.v];
    return i + 1;
  }
  if (token && token.t === "word" && token.v === "none" && spec.none) {
    delete obj.p[key];
    return i + 1;
  }
  return reject(
    site,
    `${key} needs a colour, like ${key} #b83a30 or ${key} red`,
    i,
  );
}

// A word that is not one of the options is reported, and skipped.
function readChoice(site: ValueSite, i: number): number {
  const { obj, key } = site;
  const options = site.spec.opts!;
  const token = site.toks[i];
  const listing = `${key} can be ${options.join(", ")}.`;
  if (token && token.t === "word" && options.includes(token.v)) {
    obj.p[key] = token.v;
    return i + 1;
  }
  if (token && token.t === "word") {
    site.report(
      site.line,
      token.c0,
      token.c1,
      listing + didYouMean(token.v, options),
    );
    return i + 1;
  }
  return reject(site, listing, i);
}

// The quoted words after text, lines and script settings; null when there are none.
function quotedWordsAt(site: ValueSite, i: number): string | null {
  const token = site.toks[i];
  return token && token.t === "str" ? token.v : null;
}

function rejectMissingWords(site: ValueSite, i: number): number {
  return reject(
    site,
    `${site.key} needs some words in quotes, like ${site.key} "…"`,
    i,
  );
}

function readText(site: ValueSite, i: number): number {
  const words = quotedWordsAt(site, i);
  if (words === null) return rejectMissingWords(site, i);
  site.obj.p[site.key] = words;
  return i + 1;
}

// Each use of a "lines" setting adds one line.
function readLine(site: ValueSite, i: number): number {
  const words = quotedWordsAt(site, i);
  if (words === null) return rejectMissingWords(site, i);
  const lines = site.obj.p[site.key] as string[] | undefined;
  site.obj.p[site.key] = [...(lines || []), words];
  return i + 1;
}

// A script setting such as say adds a [role, words] line to the property it feeds.
function readScriptLine(site: ValueSite, i: number): number {
  const words = quotedWordsAt(site, i);
  if (words === null) return rejectMissingWords(site, i);
  const prop = site.spec.prop!;
  const lines = site.obj.p[prop] as EditorScriptLine[] | undefined;
  site.obj.p[prop] = [...(lines || []), [site.spec.role!, words]];
  return i + 1;
}

function readPoints(site: ValueSite, i: number): number {
  const { key } = site;
  const pairs: EditorPoint[] = [];
  let next = i;
  while (numberAt(site, next) !== null && numberAt(site, next + 1) !== null) {
    pairs.push([numberAt(site, next)!, numberAt(site, next + 1)!]);
    next += 2;
  }
  if (numberAt(site, next) !== null) {
    const stray = site.toks[next]!;
    site.report(
      site.line,
      stray.c0,
      stray.c1,
      "Points come in pairs: east, south.",
    );
    next++;
  }
  if (!pairs.length)
    return reject(
      site,
      `${key} needs pairs of numbers, like ${key} 0,0 6,2 10,8`,
      i,
    );
  const points = site.obj.p[key] as EditorPoint[] | undefined;
  site.obj.p[key] = [...(points || []), ...pairs];
  return next;
}

// Reads the value starting at token `i`; returns the index of the first token it did not use.
export function readValue(site: ValueSite, i: number): number {
  switch (site.spec.t) {
    case "xy":
      return readPair(site, i);
    case "num":
    case "int":
      return readNumber(site, i);
    case "size":
      return readSize(site, i);
    case "color":
      return readColor(site, i);
    case "enum":
      return readChoice(site, i);
    case "text":
      return readText(site, i);
    case "lines":
      return readLine(site, i);
    case "script":
      return readScriptLine(site, i);
    case "points":
      return readPoints(site, i);
  }
  return i;
}
