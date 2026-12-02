function edToolInspector(box: HTMLElement): void {
  const tool = EDIT.tool!;
  const kind = AK[tool.kind];
  const fields = document.createElement("div");
  fields.className = "ed-fields";

  edAppendKindHeader(box, kind);
  box.appendChild(fields);

  if (kind.variants) {
    const variantControl = edChoice(kind.variants, tool.variant || kind.def, (variant) => {
      tool.variant = variant;
      (EDIT.lastVar ||= {})[kind.name] = variant;
      edRollLooks(tool);
      edGhostClear();
      edHint();
    });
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

  const finish = document.createElement("button");
  finish.className = "btn";
  finish.textContent = kind.multi && tool.pts.length >= 2 ? "Finish" : "Stop placing";
  finish.addEventListener("click", () => {
    if (kind.multi && tool.pts.length >= 2) edFinishLine();
    else edSetTool(null);
  });
  buttons.appendChild(finish);
  return buttons;
}

function edCount(kind: string, count: number): string {
  const label = AK[kind].label.toLowerCase();
  if (kind === "clear") return count > 1 ? `${count} clearings` : "a clearing";
  if (kind === "flatten") return count > 1 ? `${count} levelled patches` : "a levelled patch";
  if (kind === "npc") return count > 1 ? `${count} people` : "1 person";
  if (/s$/.test(label) || kind === "sheep") {
    return count > 1 ? `${label} ×${count}` : label;
  }

  const pluralSuffix = /(ch|sh|x)$/.test(label) ? "es" : "s";
  return count > 1 ? `${count} ${label}${pluralSuffix}` : `1 ${label}`;
}

function edAreaInspector(box: HTMLElement, area: EditorArea): void {
  const header = area.hdr!;
  const head = document.createElement("div");
  head.className = "ed-ihead";
  const counts: Record<string, number> = {};
  for (const object of area.objs) {
    counts[object.kind] = (counts[object.kind] || 0) + 1;
  }

  const description = area.objs.length
    ? `${area.objs.length}${area.objs.length > 1 ? " things · " : " thing · "}${entriesOf(counts)
        .slice(0, 4)
        .map(([kind, count]) => edCount(kind, count))
        .join(", ")}${Object.keys(counts).length > 4 ? "…" : ""}`
    : "Nothing here yet. Pick something on the left.";
  head.innerHTML = `<span class="ed-iicon">${edIcon("area")}</span><div><div class="ed-ikind">${escH(header.name)}</div><div class="ed-idesc">${description}</div></div>`;
  box.appendChild(head);

  const fields = document.createElement("div");
  fields.className = "ed-fields";
  box.appendChild(fields);

  const updateHeader = (update: (draft: EditorHeader) => void, delay: number) => {
    clearTimeout(EDIT.inspT);
    const commitHeader = () => {
      const draft = { ...area.hdr! };
      update(draft);
      const lines = edLines(area);
      if (area.hdr!.line !== undefined && /^\s*area\b/i.test(lines[area.hdr!.line] || "")) {
        lines[area.hdr!.line] = aheader(draft);
      } else {
        lines.unshift(aheader(draft));
      }
      edCommit(lines.join("\n"), { sel: -1 });
    };

    if (delay) EDIT.inspT = setTimeout(commitHeader, delay);
    else commitHeader();
  };

  fields.appendChild(
    edField(
      "area name",
      edInput("text", header.name, (name) =>
        updateHeader((draft) => {
          draft.name = name.trim() || "Unnamed place";
        }, 600),
      ),
    ),
  );

  fields.appendChild(
    edField(
      "subtitle",
      edInput(
        "text",
        header.title,
        (title) =>
          updateHeader((draft) => {
            draft.title = title.trim();
          }, 600),
        { placeholder: "shown under the name as you arrive" },
      ),
    ),
  );
  fields.appendChild(
    edField(
      "radius",
      edSlider(header.r, { min: 4, max: 120, step: 1, t: "num", unit: " m" }, (radius) =>
        updateHeader((draft) => {
          draft.r = radius;
        }, 250),
      ),
    ),
  );
  const row = document.createElement("div");
  row.className = "ed-row2";
  row.appendChild(
    edNum(
      header.x,
      -200,
      200,
      1,
      (v) =>
        updateHeader((draft) => {
          draft.x = v;
        }, 500),
      "east",
    ),
  );
  row.appendChild(
    edNum(
      header.z,
      -200,
      200,
      1,
      (v) =>
        updateHeader((draft) => {
          draft.z = v;
        }, 500),
      "south",
    ),
  );
  fields.appendChild(edField("centre", row));
  const note = document.createElement("p");
  note.className = "ed-note";
  note.innerHTML =
    "Drag the gold pin in the middle to move the whole area. Things keep their places relative to it.";
  fields.appendChild(note);

  const actions = document.createElement("div");
  actions.className = "ed-btns ed-foot";
  actions.innerHTML = `<button class="btn" data-a="go">Look at the middle</button><button class="btn danger" data-a="del">Delete this area…</button>`;
  actions.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    if (button.dataset.a === "go") {
      edFly(header.x, header.z, Math.max(30, header.r * 1.6));
    }
    if (button.dataset.a === "del") edConfirmDelete(area);
  });
  box.appendChild(actions);
}
