export type EditorLine = [string | null, string];

export function edLinesCtl(
  initialLines: EditorLine[],
  isScript: boolean,
  onChange: (lines: EditorLine[]) => void,
): HTMLDivElement {
  const control = document.createElement("div");
  control.className = "ed-lines";
  const lines = initialLines.map(
    ([speaker, text]) => [speaker, text] as EditorLine,
  );

  const renderLines = () => {
    control.innerHTML = "";
    lines.forEach((line, index) => {
      const lineRow = document.createElement("div");
      lineRow.className = "ed-line";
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
        lineRow.appendChild(speakerButton);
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
        renderLines();
      });
      lineRow.append(textInput, removeButton);
      control.appendChild(lineRow);
    });

    const addButton = document.createElement("button");
    addButton.className = "btn ed-add";
    addButton.textContent = "＋ Add a line";
    addButton.addEventListener("click", () => {
      const previousLine = lines[lines.length - 1];
      const nextSpeaker =
        isScript && previousLine?.[0] === "say" ? "reply" : "say";
      lines.push([isScript ? nextSpeaker : null, ""]);
      renderLines();
      control.querySelectorAll("input")[lines.length - 1]?.focus();
    });
    control.appendChild(addButton);
  };

  renderLines();
  return control;
}
