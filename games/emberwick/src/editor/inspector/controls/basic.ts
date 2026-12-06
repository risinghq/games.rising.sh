import { clamp } from "../../../core/shared.js";
import type { EditorPoint } from "../../../areas/types.js";
import { fnum } from "../../../areas/text/write.js";
import type { EditorOpts } from "../../types-state.js";

export function edField(
  label: string,
  control: Node,
  isWide = false,
): HTMLDivElement {
  const field = document.createElement("div");
  field.className = "ed-field" + (isWide ? " wide" : "");

  const labelElement = document.createElement("label");
  labelElement.textContent = label;
  field.append(labelElement, control);
  return field;
}

export function edInput(
  inputType: string,
  initialValue: string | null | undefined,
  onChange: (value: string) => void,
  options: EditorOpts = {},
): HTMLInputElement {
  const input = document.createElement("input");
  input.type = inputType;
  input.value = initialValue ?? "";
  input.spellcheck = false;
  if (options.placeholder) input.placeholder = options.placeholder;
  input.addEventListener("input", () => onChange(input.value));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
  });
  return input;
}

export function edNum(
  initialValue: number,
  minimum: number,
  maximum: number,
  step: number,
  onChange: (value: number) => void,
  unit: string,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-num";

  const input = document.createElement("input");
  input.type = "number";
  input.value = fnum(initialValue);
  input.min = String(minimum);
  input.max = String(maximum);
  input.step = String(step);
  input.addEventListener("input", () => {
    const value = parseFloat(input.value);
    if (!isNaN(value)) onChange(clamp(value, minimum, maximum));
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
  });

  control.appendChild(input);
  if (unit) {
    const unitLabel = document.createElement("span");
    unitLabel.textContent = unit;
    control.appendChild(unitLabel);
  }
  return control;
}

interface EditorSliderSpec {
  min?: number | EditorPoint;
  max?: number | EditorPoint;
  step?: number | EditorPoint;
  t?: string;
  unit?: string;
}

export function edSlider(
  initialValue: number,
  spec: EditorSliderSpec,
  onChange: (value: number) => void,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-slider";

  const range = document.createElement("input");
  range.type = "range";
  range.min = String(spec.min);
  range.max = String(spec.max);
  range.step = String(spec.step || (spec.t === "int" ? 1 : 0.1));
  range.value = String(initialValue);

  const number = document.createElement("input");
  number.type = "number";
  number.min = range.min;
  number.max = range.max;
  number.step = range.step;
  number.value = fnum(initialValue);

  range.addEventListener("input", () => {
    number.value = range.value;
    onChange(+range.value);
  });
  number.addEventListener("input", () => {
    const value = parseFloat(number.value);
    if (!isNaN(value)) {
      range.value = String(value);
      onChange(clamp(value, spec.min as number, spec.max as number));
    }
  });
  number.addEventListener("keydown", (event) => {
    if (event.key === "Enter") number.blur();
  });
  control.append(range, number);
  return control;
}
