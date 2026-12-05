import type {
  EditorKind,
  EditorObject,
  EditorPoint,
} from "../../areas/types.js";
import { edInput, edNum, edSlider } from "../inspector_controls/basic.js";
import { edChoice, edColor } from "../inspector_controls/choice_color.js";
import type { EditorLine } from "../inspector_controls/lines.js";
import { edLinesCtl } from "../inspector_controls/lines.js";
import type { EditorObjectUpdate } from ".//index.js";

export function edCreateObjectPropertyControl(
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
    return edCreateObjectSizeControl(key, value as EditorPoint, spec, update);
  }

  if (spec.t === "lines") {
    const lines = ((object.p[key] as string[] | undefined) || []).map(
      (line): EditorLine => [null, line],
    );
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
