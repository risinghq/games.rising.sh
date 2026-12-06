export function edChoice(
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
    .map(
      (option) =>
        `<option${option === currentValue ? " selected" : ""}>${option}</option>`,
    )
    .join("");
  select.addEventListener("change", () => {
    onChange(select.value);
    select.blur();
  });
  return select;
}

export function edColor(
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
