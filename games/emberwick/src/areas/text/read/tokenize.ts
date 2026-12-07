// ---- reading the text: one line into tokens ---------------------------------------------------------
import type { EditorLineTokens, EditorToken } from "../../types.js";

const OPENING_QUOTES = '"“”„';
const CLOSING_QUOTES = '"“”';
const SKIPPED_CHARACTERS = " \t,\r";
const WORD_ENDERS = " \t,#\r";
const HEX_COLOR = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![^\s,])/;
const NUMBER_WORD = /^[-+]?(\d+\.?\d*|\.\d+)$/;
const UNCLOSED_QUOTE_MESSAGE = "This text needs a closing quote mark.";

function expandShortHex(digits: string): string {
  return digits.length === 3
    ? [...digits].map((digit) => digit + digit).join("")
    : digits;
}

function scanHexColor(line: string, start: number): EditorToken | null {
  const match = HEX_COLOR.exec(line.slice(start));
  if (!match) return null;
  const hex = expandShortHex(match[1]!).toLowerCase();
  return { t: "col", v: "#" + hex, c0: start, c1: start + match[0].length };
}

// A backslash quotes the next character. An unclosed quote runs to the end of the line.
function scanQuoted(
  line: string,
  start: number,
): { token: EditorToken; closed: boolean } {
  let text = "";
  let end = start + 1;
  while (end < line.length && !CLOSING_QUOTES.includes(line.charAt(end))) {
    if (line[end] === "\\" && end + 1 < line.length) {
      text += line.charAt(end + 1);
      end += 2;
    } else {
      text += line.charAt(end++);
    }
  }
  const closed = end < line.length;
  return {
    token: { t: "str", v: text, c0: start, c1: closed ? end + 1 : line.length },
    closed,
  };
}

function scanWord(line: string, start: number): EditorToken {
  let end = start;
  while (
    end < line.length &&
    !WORD_ENDERS.includes(line.charAt(end)) &&
    !OPENING_QUOTES.includes(line.charAt(end))
  ) {
    end++;
  }
  const text = line.slice(start, end);
  if (NUMBER_WORD.test(text))
    return { t: "num", v: parseFloat(text), c0: start, c1: end };
  return { t: "word", v: text.toLowerCase(), raw: text, c0: start, c1: end };
}

export function atokenize(line: string): EditorLineTokens {
  const toks: EditorToken[] = [];
  let comment: EditorLineTokens["comment"] = null;
  let err: EditorLineTokens["err"] = null;
  let i = 0;
  while (i < line.length) {
    const ch = line.charAt(i);
    if (SKIPPED_CHARACTERS.includes(ch)) {
      i++;
    } else if (ch === "#") {
      const color = scanHexColor(line, i);
      if (!color) {
        comment = { c0: i, text: line.slice(i) };
        break;
      }
      toks.push(color);
      i = color.c1;
    } else if (OPENING_QUOTES.includes(ch)) {
      const { token, closed } = scanQuoted(line, i);
      toks.push(token);
      if (!closed) {
        err = { c0: i, c1: line.length, msg: UNCLOSED_QUOTE_MESSAGE };
        break;
      }
      i = token.c1;
    } else {
      const word = scanWord(line, i);
      toks.push(word);
      i = word.c1;
    }
  }
  return { toks, comment, err };
}
