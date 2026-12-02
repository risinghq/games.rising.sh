type EditorObjectUpdate = (update: (draft: EditorDraft) => void, delay?: number) => void;

function edRenderInspector(): void {
  const box = EDIT.ui?.insp;
  if (!box) return;

  box.innerHTML = "";
  if (EDIT.tool) {
    edToolInspector(box);
    return;
  }

  const area = EDIT.area;
  if (!area) {
    edEmptyInspector(box);
    return;
  }

  const selectedObject = area.objs[EDIT.sel];
  if (!selectedObject) {
    edAreaInspector(box, area);
    return;
  }

  edObjectInspector(box, area, selectedObject);
}

function edEmptyInspector(box: HTMLElement): void {
  const hasAreas = AREAS.list.length > 0;
  box.innerHTML = hasAreas
    ? `<div class="ed-empty"><p>None of your places is here.</p><p>Choose one from the list at the top to go to it, or pick something on the left and click the ground to start a new place right here. There’s also <button class="btn" id="edEx">an example hamlet</button> to take apart.</p></div>`
    : `<div class="ed-empty"><p>You haven’t made any places yet.</p><p>Choose something from the list on the left and click the ground: a new place begins wherever you put it. Or start from <button class="btn" id="edEx">an example hamlet</button>.</p></div>`;

  $("edEx").addEventListener("click", () => edNewArea("example"));
}

function edObjectInspector(box: HTMLElement, area: EditorArea, object: EditorObject): void {
  const kind = AK[object.kind];
  const handle = area.handles.find((candidate) => candidate.obj === object);
  const updateObject = edCreateObjectUpdate(object);

  edAppendKindHeader(box, kind);
  if (handle?.err) edAppendObjectBuildError(box, handle.err);
  edAppendObjectFields(box, object, kind, updateObject);
  edAppendObjectActions(box);
}

function edAppendKindHeader(box: HTMLElement, kind: EditorKind): void {
  const header = document.createElement("div");
  header.className = "ed-ihead";
  header.innerHTML = `<span class="ed-iicon">${edIcon(kind.icon)}</span><div><div class="ed-ikind">${escH(kind.label)}</div><div class="ed-idesc">${escH(kind.desc)}</div></div>`;
  box.appendChild(header);
}

function edAppendObjectBuildError(box: HTMLElement, message: string): void {
  const error = document.createElement("div");
  error.className = "ed-ierr";
  error.textContent = `It couldn’t be built: ${message}`;
  box.appendChild(error);
}

function edCreateObjectUpdate(object: EditorObject): EditorObjectUpdate {
  return (update, delay) => {
    const draft = edObjCopy(EDIT.sel);
    update(draft);
    clearTimeout(EDIT.inspT);

    const applyUpdate = () => {
      const selectedIndex = EDIT.area!.objs.indexOf(object);
      edReplaceObj(selectedIndex >= 0 ? selectedIndex : EDIT.sel, draft);
    };

    if (delay) EDIT.inspT = setTimeout(applyUpdate, delay);
    else applyUpdate();
  };
}

function edAppendObjectFields(
  box: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  const fields = document.createElement("div");
  fields.className = "ed-fields";
  box.appendChild(fields);

  edAppendObjectNameFields(fields, object, kind, update);
  edAppendObjectPlacementFields(fields, object, kind, update);
  edAppendObjectPropertyFields(fields, object, kind, update);

  if (kind.multi) edAppendMultiPointControls(fields, object, update);
}

function edAppendObjectNameFields(
  fields: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  if (kind.variants) {
    const variantControl = edChoice(kind.variants, object.variant || kind.def, (variant) => {
      (EDIT.lastVar ||= {})[kind.name] = variant;
      update((draft) => {
        draft.variant = variant;
        if (kind.name === "house") {
          delete draft.p.size;
          delete draft.p.roof;
          delete draft.p.wall;
          delete draft.p.roofcolor;
          delete draft.p.door;
        }
      });
    });
    fields.appendChild(edField("kind", variantControl));
  }

  if (kind.named) {
    const nameControl = edInput(
      "text",
      object.name,
      (name) =>
        update((draft) => {
          draft.name = name.trim();
        }, 500),
      { placeholder: kind.name === "npc" ? "Stranger" : "no name" },
    );
    fields.appendChild(edField("name", nameControl));
  }
}

function edAppendObjectPlacementFields(
  fields: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  if (!kind.multi) {
    const position = object.p.at || [0, 0];
    const positionFields = document.createElement("div");
    positionFields.className = "ed-row2";
    positionFields.appendChild(
      edNum(
        position[0],
        -400,
        400,
        EDIT.snap || 0.1,
        (x) => {
          update((draft) => {
            draft.p.at = [x, draft.p.at![1]];
          }, 300);
        },
        "east",
      ),
    );
    positionFields.appendChild(
      edNum(
        position[1],
        -400,
        400,
        EDIT.snap || 0.1,
        (z) => {
          update((draft) => {
            draft.p.at = [draft.p.at![0], z];
          }, 300);
        },
        "south",
      ),
    );
    fields.appendChild(edField("at", positionFields));
  }

  if (kind.rot) {
    const rotationControl = edRot((object.p.rot as number | undefined) || 0, (rotation) => {
      update((draft) => {
        if (rotation) draft.p.rot = rotation;
        else delete draft.p.rot;
      }, 120);
    });
    fields.appendChild(edField("rot", rotationControl));
  }

  if (kind.scale) {
    const scale = kind.scale;
    const scaleControl = edSlider(object.p.scale ?? (scale.def as number), scale, (value) =>
      update((draft) => {
        draft.p.scale = value;
      }, 250),
    );
    fields.appendChild(edField("scale", scaleControl));
  }

  if (kind.lift) {
    const liftControl = edSlider((object.p.y as number | undefined) ?? 0, kind.keys.y, (height) =>
      update((draft) => {
        if (height) draft.p.y = height;
        else delete draft.p.y;
      }, 250),
    );
    fields.appendChild(edField("lift", liftControl));
  }
}

function edAppendObjectPropertyFields(
  fields: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  const properties = aprops(object);

  for (const [key, spec] of entriesOf(kind.props)) {
    if (key === "roam" && properties.mode !== "wander") continue;
    if (key === "route" && properties.mode !== "patrol") continue;

    const control = edObjectPropertyControl(object, key, spec, properties[key], update);
    if (!control) continue;

    const label = spec.label || key;
    const isWide = spec.t === "lines" || spec.t === "script";
    fields.appendChild(edField(label, control, isWide));
  }
}

function edObjectPropertyControl(
  object: EditorObject,
  key: string,
  spec: EditorKind["props"][string],
  value: unknown,
  update: EditorObjectUpdate,
): Node | null {
  if (spec.t === "num" || spec.t === "int") {
    return edSlider(value as number, spec, (nextValue) => {
      update((draft) => {
        draft.p[key] = nextValue;
      }, 250);
    });
  }

  if (spec.t === "enum") {
    return edChoice(spec.opts!, value as string, (nextValue) => {
      update((draft) => {
        draft.p[key] = nextValue;
      });
    });
  }

  if (spec.t === "color") {
    return edColor(value as string | null, Boolean(spec.none), (nextValue) => {
      update((draft) => {
        if (nextValue === null) delete draft.p[key];
        else draft.p[key] = nextValue;
      }, 200);
    });
  }

  if (spec.t === "text") {
    return edInput("text", String(value || ""), (nextValue) => {
      update((draft) => {
        if (nextValue.trim()) draft.p[key] = nextValue;
        else delete draft.p[key];
      }, 500);
    });
  }

  if (spec.t === "size") {
    return edObjectSizeControl(key, value as EditorPoint, spec, update);
  }

  if (spec.t === "lines") {
    const lines = ((object.p[key] as string[] | undefined) || []).map((line): EditorLine => [
      null,
      line,
    ]);
    return edLinesCtl(lines, false, (nextLines) => {
      update((draft) => {
        if (nextLines.length) draft.p[key] = nextLines.map((line) => line[1]);
        else delete draft.p[key];
      }, 500);
    });
  }

  if (spec.t === "script") {
    const lines = (object.p[key] as EditorLine[] | undefined) || [];
    return edLinesCtl(lines, true, (nextLines) => {
      update((draft) => {
        if (nextLines.length) draft.p[key] = nextLines;
        else delete draft.p[key];
      }, 500);
    });
  }

  if (spec.t === "points") {
    const points = (object.p[key] as EditorPoint[] | undefined) || [];
    const note = document.createElement("div");
    note.className = "ed-note";
    note.textContent = points.length
      ? `${points.length} points`
      : "none yet — write them in the text: route 0,0 6,0 6,6";
    return note;
  }

  return null;
}

function edObjectSizeControl(
  key: string,
  size: EditorPoint,
  spec: EditorKind["props"][string],
  update: EditorObjectUpdate,
): HTMLElement {
  const minimum = spec.min as EditorPoint;
  const maximum = spec.max as EditorPoint;
  const row = document.createElement("div");
  row.className = "ed-row2";

  row.appendChild(
    edNum(
      size[0],
      minimum[0],
      maximum[0],
      0.5,
      (width) => {
        update((draft) => {
          const currentSize = draft.p[key] as EditorPoint | undefined;
          draft.p[key] = [width, (currentSize || size)[1]];
        }, 300);
      },
      "wide",
    ),
  );

  row.appendChild(
    edNum(
      size[1],
      minimum[1],
      maximum[1],
      0.5,
      (depth) => {
        update((draft) => {
          const currentSize = draft.p[key] as EditorPoint | undefined;
          draft.p[key] = [(currentSize || size)[0], depth];
        }, 300);
      },
      "deep",
    ),
  );

  return row;
}

function edAppendMultiPointControls(
  fields: HTMLElement,
  object: EditorObject,
  update: EditorObjectUpdate,
): void {
  const pointCount = (object.p.points || []).length;
  const note = document.createElement("div");
  note.className = "ed-note";
  note.innerHTML = `${pointCount} points. Drag the dots in the view to bend it.`;

  const addPointButton = document.createElement("button");
  addPointButton.className = "btn";
  addPointButton.textContent = "Add a point";
  addPointButton.addEventListener("click", () =>
    update((draft) => {
      const points = draft.p.points;
      if (!points?.length) return;

      const last = points[points.length - 1];
      const previous = points[points.length - 2] || [last[0] - 3, last[1]];
      points.push([
        edSnap(last[0] + (last[0] - previous[0])),
        edSnap(last[1] + (last[1] - previous[1])),
      ]);
    }),
  );

  const removePointButton = document.createElement("button");
  removePointButton.className = "btn";
  removePointButton.textContent = "Remove last";
  removePointButton.disabled = pointCount <= 2;
  removePointButton.addEventListener("click", () =>
    update((draft) => {
      draft.p.points?.pop();
    }),
  );

  const buttons = document.createElement("div");
  buttons.className = "ed-btns";
  buttons.append(addPointButton, removePointButton);
  note.appendChild(buttons);
  fields.appendChild(edField("points", note));
}

function edAppendObjectActions(box: HTMLElement): void {
  const buttons = document.createElement("div");
  buttons.className = "ed-btns ed-foot";
  buttons.innerHTML = `<button class="btn" data-a="dup" title="Ctrl+D">Duplicate</button><button class="btn" data-a="focus" title="F">Look at it</button><button class="btn danger" data-a="del" title="Delete">Remove</button>`;
  buttons.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;

    if (button.dataset.a === "dup") edDuplicate();
    if (button.dataset.a === "del") edDeleteSel();
    if (button.dataset.a === "focus") {
      const handle = edSelHandle();
      if (handle?.anchor)
        edFly(handle.anchor.x, handle.anchor.z, Math.max(14, handle.anchor.r * 4));
    }
  });
  box.appendChild(buttons);
}
