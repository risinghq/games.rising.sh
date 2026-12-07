import type {
  EditorKind,
  EditorObject,
  EditorPoint,
} from "../../areas/types.js";
import { edInput, edNum, edSlider } from "./controls/basic.js";
import { edChoice, edColor } from "./controls/choice-color.js";
import type { EditorLine } from "./controls/lines.js";
import { edLinesCtl } from "./controls/lines.js";
import type { EditorObjectUpdate } from "./index.js";

interface PropertyControlRequest {
  object: EditorObject;
  key: string;
  spec: EditorKind["props"][string];
  value: unknown;
  update: EditorObjectUpdate;
}

type PropertyControlBuilder = (request: PropertyControlRequest) => Node | null;

// Writes the edited value into the object's property, or removes the property when it is empty.
function writeProperty(
  { key, update }: PropertyControlRequest,
  value: unknown,
  isEmpty: boolean,
  debounceMs?: number,
): void {
  update((draft) => {
    if (isEmpty) delete draft.p[key];
    else draft.p[key] = value;
  }, debounceMs);
}

function edCreateNumberControl(request: PropertyControlRequest): Node {
  return edSlider(request.value as number, request.spec, (nextValue) => {
    writeProperty(request, nextValue, false, 250);
  });
}

function edCreateEnumControl(request: PropertyControlRequest): Node {
  return edChoice(request.spec.opts!, request.value as string, (nextValue) => {
    writeProperty(request, nextValue, false);
  });
}

function edCreateColorControl(request: PropertyControlRequest): Node {
  return edColor(
    request.value as string | null,
    Boolean(request.spec.none),
    (nextValue) => {
      writeProperty(request, nextValue, nextValue === null, 200);
    },
  );
}

function edCreateTextControl(request: PropertyControlRequest): Node {
  return edInput("text", String(request.value || ""), (nextValue) => {
    writeProperty(request, nextValue, !nextValue.trim(), 500);
  });
}

function edCreateLinesControl(request: PropertyControlRequest): Node {
  const lines = (
    (request.object.p[request.key] as string[] | undefined) || []
  ).map((line): EditorLine => [null, line]);
  return edLinesCtl(lines, false, (nextLines) => {
    writeProperty(
      request,
      nextLines.map((line) => line[1]),
      !nextLines.length,
      500,
    );
  });
}

function edCreateScriptControl(request: PropertyControlRequest): Node {
  const lines =
    (request.object.p[request.key] as EditorLine[] | undefined) || [];
  return edLinesCtl(lines, true, (nextLines) => {
    writeProperty(request, nextLines, !nextLines.length, 500);
  });
}

function edCreatePointsNote(request: PropertyControlRequest): Node {
  const points =
    (request.object.p[request.key] as EditorPoint[] | undefined) || [];
  const note = document.createElement("div");
  note.className = "ed-note";
  note.textContent = points.length
    ? `${points.length} points`
    : "none yet — write them in the text: route 0,0 6,0 6,6";
  return note;
}

const CONTROL_BUILDERS: Record<string, PropertyControlBuilder> = {
  num: edCreateNumberControl,
  int: edCreateNumberControl,
  enum: edCreateEnumControl,
  color: edCreateColorControl,
  text: edCreateTextControl,
  size: ({ key, spec, value, update }) =>
    edCreateObjectSizeControl(key, value as EditorPoint, spec, update),
  lines: edCreateLinesControl,
  script: edCreateScriptControl,
  points: edCreatePointsNote,
};

export function edCreateObjectPropertyControl(
  object: EditorObject,
  key: string,
  spec: EditorKind["props"][string],
  value: unknown,
  update: EditorObjectUpdate,
): Node | null {
  const build = Object.hasOwn(CONTROL_BUILDERS, spec.t)
    ? CONTROL_BUILDERS[spec.t]
    : undefined;
  return build ? build({ object, key, spec, value, update }) : null;
}

function edCreateObjectSizeControl(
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
