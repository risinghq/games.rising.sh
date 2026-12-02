function edField(label: string, control: Node, isWide = false): HTMLDivElement {
  const field = document.createElement("div");
  field.className = "ed-field" + (isWide ? " wide" : "");

  const labelElement = document.createElement("label");
  labelElement.textContent = label;
  field.append(labelElement, control);
  return field;
}

function edInput(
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

function edNum(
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
function edSlider(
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

function edRot(initialDegrees: number, onChange: (degrees: number) => void): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-rot";

  const dial = document.createElement("div");
  dial.className = "ed-dial";
  dial.title = "Drag to turn";
  dial.innerHTML =
    '<span class="n">N</span><span class="e">E</span><span class="s">S</span><span class="w">W</span><i></i>';
  const needle = dial.querySelector<HTMLElement>("i")!;
  // on the map north is up: rot 0 faces south (down), 90 east (right)
  const renderRotation = (degrees: number) => {
    needle.style.transform = `rotate(${-degrees}deg)`;
  };

  const number = document.createElement("input");
  number.type = "number";
  number.min = "0";
  number.max = "359";
  number.step = "15";
  number.value = String(Math.round(initialDegrees));

  const setRotation = (degrees: number) => {
    const normalizedDegrees = ((Math.round(degrees) % 360) + 360) % 360;
    number.value = String(normalizedDegrees);
    renderRotation(normalizedDegrees);
    onChange(normalizedDegrees);
  };
  renderRotation(initialDegrees);

  const setRotationFromPointer = (event: PointerEvent) => {
    const bounds = dial.getBoundingClientRect();
    const offsetX = event.clientX - (bounds.left + bounds.width / 2);
    const offsetY = event.clientY - (bounds.top + bounds.height / 2);
    let degrees = (Math.atan2(offsetX, offsetY) * 180) / Math.PI;
    degrees = (degrees + 360) % 360;
    if (!event.shiftKey) degrees = Math.round(degrees / 15) * 15;
    setRotation(degrees);
  };

  dial.addEventListener("pointerdown", (event) => {
    dial.setPointerCapture(event.pointerId);
    setRotationFromPointer(event);
    dial.onpointermove = setRotationFromPointer;
  });
  dial.addEventListener("pointerup", () => {
    dial.onpointermove = null;
  });
  number.addEventListener("input", () => {
    const degrees = parseFloat(number.value);
    if (!isNaN(degrees)) setRotation(degrees);
  });
  const turnLeft = document.createElement("button");
  turnLeft.className = "btn";
  turnLeft.textContent = "↺";
  turnLeft.title = "Turn left 15° (Shift+R)";
  turnLeft.addEventListener("click", () => setRotation(+number.value - 15));

  const turnRight = document.createElement("button");
  turnRight.className = "btn";
  turnRight.textContent = "↻";
  turnRight.title = "Turn right 15° (R)";
  turnRight.addEventListener("click", () => setRotation(+number.value + 15));

  control.append(dial, turnLeft, number, turnRight);
  return control;
}

function edChoice(
  options: string[],
  currentValue: string | null,
  onChange: (value: string) => void,
): HTMLElement {
  if (options.length <= 4 && options.join("").length <= 24) {
    const segmentedControl = document.createElement("div");
    segmentedControl.className = "ed-seg";
    for (const option of options) {
      const button = document.createElement("button");
      button.className = "btn";
      button.textContent = option;
      button.setAttribute("aria-pressed", String(option === currentValue));
      button.addEventListener("click", () => {
        for (const child of segmentedControl.children) {
          child.setAttribute("aria-pressed", String(child === button));
        }
        onChange(option);
      });
      segmentedControl.appendChild(button);
    }
    return segmentedControl;
  }

  const select = document.createElement("select");
  select.innerHTML = options
    .map((option) => `<option${option === currentValue ? " selected" : ""}>${option}</option>`)
    .join("");
  select.addEventListener("change", () => {
    onChange(select.value);
    select.blur();
  });
  return select;
}

function edColor(
  currentColor: string | null | undefined,
  allowNone: boolean,
  onChange: (value: string | null) => void,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-color";

  const colorPicker = document.createElement("input");
  colorPicker.type = "color";
  colorPicker.value = currentColor || "#8a6a48";

  const textInput = document.createElement("input");
  textInput.type = "text";
  textInput.value = currentColor || "";
  textInput.placeholder = allowNone ? "none" : "";
  textInput.maxLength = 7;
  textInput.spellcheck = false;
  colorPicker.addEventListener("input", () => {
    textInput.value = colorPicker.value;
    onChange(colorPicker.value);
  });
  textInput.addEventListener("input", () => {
    const value = textInput.value.trim();
    if (/^#[0-9a-f]{6}$/i.test(value)) {
      colorPicker.value = value;
      onChange(value.toLowerCase());
    } else if (!value && allowNone) onChange(null);
  });
  control.append(colorPicker, textInput);
  if (allowNone) {
    const clearButton = document.createElement("button");
    clearButton.className = "btn";
    clearButton.textContent = "none";
    clearButton.addEventListener("click", () => {
      textInput.value = "";
      onChange(null);
    });
    control.appendChild(clearButton);
  }
  return control;
}
type EditorLine = [string | null, string];
function edLinesCtl(
  initialLines: EditorLine[],
  isScript: boolean,
  onChange: (lines: EditorLine[]) => void,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-lines";
  const lines = initialLines.map(([speaker, text]) => [speaker, text] as EditorLine);

  const draw = () => {
    control.innerHTML = "";
    lines.forEach((line, index) => {
      const row = document.createElement("div");
      row.className = "ed-line";
      if (isScript) {
        const speakerButton = document.createElement("button");
        speakerButton.className = "btn who";
        speakerButton.textContent = line[0] === "reply" ? "you" : "they";
        speakerButton.title = "Who says it";
        speakerButton.addEventListener("click", () => {
          line[0] = line[0] === "reply" ? "say" : "reply";
          speakerButton.textContent = line[0] === "reply" ? "you" : "they";
          onChange(lines);
        });
        row.appendChild(speakerButton);
      }
      const textInput = document.createElement("input");
      textInput.type = "text";
      textInput.value = line[1];
      textInput.addEventListener("input", () => {
        line[1] = textInput.value;
        onChange(lines.filter((entry) => entry[1].trim()));
      });
      const removeButton = document.createElement("button");
      removeButton.className = "btn";
      removeButton.textContent = "✕";
      removeButton.title = "Remove";
      removeButton.addEventListener("click", () => {
        lines.splice(index, 1);
        onChange(lines);
        draw();
      });
      row.append(textInput, removeButton);
      control.appendChild(row);
    });

    const addButton = document.createElement("button");
    addButton.className = "btn ed-add";
    addButton.textContent = "＋ Add a line";
    addButton.addEventListener("click", () => {
      const previousLine = lines[lines.length - 1];
      const nextSpeaker = isScript && previousLine?.[0] === "say" ? "reply" : "say";
      lines.push([isScript ? nextSpeaker : null, ""]);
      draw();
      control.querySelectorAll("input")[lines.length - 1]?.focus();
    });
    control.appendChild(addButton);
  };

  draw();
  return control;
}
