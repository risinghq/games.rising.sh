// ---- editor dialogs: the key line under the text -------------------------------------------------------
import { escH, valuesOf } from "../../core/shared.js";
import type { EditorKind, EditorPropSpec } from "../../areas/types.js";
import { ACATS } from "../../areas/types.js";
import { AK, AKA } from "../../areas/catalogue/kinds.js";
import { EDIT } from "../types-state.js";

// The kind a line's first word names, directly or by alias.
export function edKindNamed(word: string): EditorKind | undefined {
  const alias = AKA[word];
  return AK[word] || (alias ? AK[alias] : undefined);
}

const KEY_HELP_AREA_HTML =
  '<b>area</b> "name" · at x, z · radius 4–120 · title "…"';
const KEY_HELP_KINDS_PER_CATEGORY = 3;

// The range or shape a setting takes, as the key line shows it.
function settingShape(spec: EditorPropSpec): string {
  if (spec.t === "num" || spec.t === "int") return `${spec.min}–${spec.max}`;
  if (spec.t === "size") return "WxD";
  if (spec.t === "color") return "#hex";
  if (spec.t === "points") return "x,z x,z…";
  return '"…"';
}

function keySignature(kind: EditorKind, key: string): string {
  const spec = kind.keys[key];
  if (key === "at") return "at x, z";
  if (key === "rot") return "rot °";
  if (key === "y") return "y lift";
  if (!spec) return key;
  if (spec.t === "enum")
    return spec.bare ? spec.opts!.join("|") : `${key} ${spec.opts!.join("|")}`;
  if (spec.t === "script") return 'say "…" reply "…"';
  return `${key} ${settingShape(spec)}`;
}

// What the thing on the caret's line can be told.
function edKeySig(kind: EditorKind) {
  return kind.korder.map((key) => keySignature(kind, key)).join(" · ");
}

// The word that starts the line the caret is on; a carried-on line belongs to the one above.
function caretLineKeyword(ta: HTMLTextAreaElement): string {
  const lines = ta.value.split("\n");
  let index = ta.value.slice(0, ta.selectionStart).split("\n").length - 1;
  while (index > 0 && /^[ \t]/.test(lines[index] || "")) index--;
  return (lines[index] || "").trim().split(/\s+/)[0]!.toLowerCase();
}

function keyHelpHint(): string {
  const examples = ACATS.map((category: string) =>
    valuesOf(AK)
      .filter((k: EditorKind) => k.cat === category)
      .slice(0, KEY_HELP_KINDS_PER_CATEGORY)
      .map((k: EditorKind) => k.name)
      .join(", "),
  ).join(" · ");
  return "Start a line with what it is: " + examples + "…";
}

function keyHelpHtml(word: string): string {
  if (word === "area") return KEY_HELP_AREA_HTML;
  const kind = edKindNamed(word);
  if (!kind) return keyHelpHint();
  const variants = kind.variants ? " " + kind.variants.join("|") : "";
  const named = kind.named ? ' "name"' : "";
  return `<b>${kind.name}</b>${variants}${named} · ${escH(edKeySig(kind))}`;
}

export function edKeyHelp(kind?: string | null) {
  const ui = EDIT.ui;
  if (!ui || !ui.keys) return;
  const html = keyHelpHtml(kind || caretLineKeyword(ui.ta));
  if (html !== EDIT.keyHtml) {
    EDIT.keyHtml = html;
    ui.keys.innerHTML = html;
  }
}
