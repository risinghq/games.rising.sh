import type { EditorKind } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import type { EditorTool } from "../types-state.js";
import { EDIT } from "../types-state.js";
import { edGhostClear } from "../ghost.js";
import { edFinishLine, edSetTool } from "../objects/index.js";
import { edRollLooks } from "../tool-looks.js";
import { edHint } from "../view-slot.js";
import { edField } from "./controls/basic.js";
import { edChoice } from "./controls/choice-color.js";
import { edRot } from "./controls/rotation.js";
import { edAppendKindHeader } from "./kind-header.js";

export function edToolInspector(box: HTMLElement): void {
  const tool = EDIT.tool!;
  const kind = AK[tool.kind];
  if (!kind) return;
  const fields = document.createElement("div");
  fields.className = "ed-fields";

  edAppendKindHeader(box, kind);
  box.appendChild(fields);

  if (kind.variants) {
    const variantControl = edChoice(
      kind.variants,
      tool.variant || kind.def,
      (variant) => {
        tool.variant = variant;
        (EDIT.lastVar ||= {})[kind.name] = variant;
        edRollLooks(tool);
        edGhostClear();
        edHint();
      },
    );
    fields.appendChild(edField("kind", variantControl));
  }

  if (kind.rot && !kind.multi) {
    const rotationControl = edRot(tool.rot || 0, (rotation) => {
      tool.rot = rotation;
      edGhostClear();
      edHint();
    });
    fields.appendChild(edField("turn", rotationControl));
  }

  const instructions = document.createElement("p");
  instructions.className = "ed-note";
  instructions.innerHTML = edToolInstructions(kind);
  fields.appendChild(instructions);
  fields.appendChild(edToolActions(kind, tool));
}

function edToolInstructions(kind: EditorKind): string {
  if (kind.multi) {
    return "Click along the ground to set its points, then press <kbd>Enter</kbd> (or double-click). <kbd>Backspace</kbd> takes back the last point.";
  }

  if (kind.sticky) {
    const plantInstructions = kind.plant
      ? " — each comes out with its own shape and turn, unless you set one here"
      : "";
    return `Click the ground as many times as you like${plantInstructions}. <kbd>Esc</kbd> or right-click when you’re done.`;
  }

  return "Click the ground to place it. You can change everything about it afterwards.";
}

function edToolActions(kind: EditorKind, tool: EditorTool): HTMLElement {
  const buttons = document.createElement("div");
  buttons.className = "ed-btns ed-foot";

  const canFinishLine = () => kind.multi && tool.pts.length >= 2;
  const finish = document.createElement("button");
  finish.className = "btn";
  finish.textContent = canFinishLine() ? "Finish" : "Stop placing";
  finish.addEventListener("click", () => {
    if (canFinishLine()) edFinishLine();
    else edSetTool(null);
  });
  buttons.appendChild(finish);
  return buttons;
}

// A short phrase for `count` objects of one kind, such as "3 trees" or "a clearing".
export function edCount(kind: string, count: number): string {
  const label = AK[kind]?.label.toLowerCase() ?? kind;
  const several = count > 1;
  if (kind === "clear") return several ? `${count} clearings` : "a clearing";
  if (kind === "flatten")
    return several ? `${count} levelled patches` : "a levelled patch";
  if (kind === "npc") return several ? `${count} people` : "1 person";
  if (label.endsWith("s") || kind === "sheep")
    return several ? `${label} ×${count}` : label;

  const pluralSuffix = /(ch|sh|x)$/.test(label) ? "es" : "s";
  return several ? `${count} ${label}${pluralSuffix}` : `1 ${label}`;
}
