// The inspector for an area header: its name, subtitle, radius and centre.
// Every edit rewrites the area's `area ...` line in the source text and commits it.
import { entriesOf, escH } from "../core/shared.js";
import type { EditorArea, EditorHeader } from "../areas/types.js";
import { aheader } from "../areas/text/write.js";
import { EDIT } from "./types_state.js";
import { edIcon } from "./ui_assets.js";
import { edFly } from "./camera_pick.js";
import { edCommit, edLines } from "./objects/index.js";
import {
  edField,
  edInput,
  edNum,
  edSlider,
} from "./inspector_controls/basic.js";
import { edCount } from "./inspector_views.js";
import { edConfirmDelete } from "./dialogs/import.js";

const AREA_SLIDER_COMMIT_DELAY_MS = 250;
const AREA_COORDINATE_COMMIT_DELAY_MS = 500;
const AREA_TEXT_COMMIT_DELAY_MS = 600;
const AREA_MAX_SHOWN_KINDS = 4;
const AREA_COORDINATE_LIMIT = 200;

export function edAreaInspector(box: HTMLElement, area: EditorArea): void {
  const header = area.hdr!;
  box.appendChild(edAreaHead(area, header));

  const fields = document.createElement("div");
  fields.className = "ed-fields";
  box.appendChild(fields);

  const updateHeader = edHeaderUpdater(area);
  fields.appendChild(edAreaNameField(header, updateHeader));
  fields.appendChild(edAreaSubtitleField(header, updateHeader));
  fields.appendChild(edAreaRadiusField(header, updateHeader));
  fields.appendChild(edAreaCentreField(header, updateHeader));

  const note = document.createElement("p");
  note.className = "ed-note";
  note.innerHTML =
    "Drag the gold pin in the middle to move the whole area. Things keep their places relative to it.";
  fields.appendChild(note);

  box.appendChild(edAreaActions(area, header));
}

type EditHeader = (
  change: (draft: EditorHeader) => void,
  delayMs: number,
) => void;

function edAreaHead(area: EditorArea, header: EditorHeader): HTMLElement {
  const head = document.createElement("div");
  head.className = "ed-ihead";
  head.innerHTML = `<span class="ed-iicon">${edIcon("area")}</span><div><div class="ed-ikind">${escH(header.name)}</div><div class="ed-idesc">${edAreaDescription(area)}</div></div>`;
  return head;
}

// "5 things · 2 trees, 3 barrels", listing the first few kinds.
function edAreaDescription(area: EditorArea): string {
  if (!area.objs.length) return "Nothing here yet. Pick something on the left.";

  const counts: Record<string, number> = {};
  for (const object of area.objs) {
    counts[object.kind] = (counts[object.kind] || 0) + 1;
  }
  const total = `${area.objs.length}${area.objs.length > 1 ? " things · " : " thing · "}`;
  const kinds = entriesOf(counts)
    .slice(0, AREA_MAX_SHOWN_KINDS)
    .map(([kind, count]) => edCount(kind, count))
    .join(", ");
  const more = Object.keys(counts).length > AREA_MAX_SHOWN_KINDS ? "…" : "";
  return total + kinds + more;
}

// Returns a function that applies a change to a copy of the header, writes it back over the
// area's header line and commits. A delay debounces typing and dragging.
function edHeaderUpdater(area: EditorArea): EditHeader {
  return (change, delayMs) => {
    clearTimeout(EDIT.inspT);
    const commitHeader = () => {
      const draft = { ...area.hdr! };
      change(draft);
      const lines = edLines(area);
      const headerLine = area.hdr!.line;
      if (
        headerLine !== undefined &&
        /^\s*area\b/i.test(lines[headerLine] || "")
      ) {
        lines[headerLine] = aheader(draft);
      } else {
        lines.unshift(aheader(draft));
      }
      edCommit(lines.join("\n"), { sel: -1 });
    };

    if (delayMs) EDIT.inspT = setTimeout(commitHeader, delayMs);
    else commitHeader();
  };
}

function edAreaNameField(
  header: EditorHeader,
  updateHeader: EditHeader,
): HTMLElement {
  return edField(
    "area name",
    edInput("text", header.name, (name) =>
      updateHeader((draft) => {
        draft.name = name.trim() || "Unnamed place";
      }, AREA_TEXT_COMMIT_DELAY_MS),
    ),
  );
}

function edAreaSubtitleField(
  header: EditorHeader,
  updateHeader: EditHeader,
): HTMLElement {
  return edField(
    "subtitle",
    edInput(
      "text",
      header.title,
      (title) =>
        updateHeader((draft) => {
          draft.title = title.trim();
        }, AREA_TEXT_COMMIT_DELAY_MS),
      { placeholder: "shown under the name as you arrive" },
    ),
  );
}

function edAreaRadiusField(
  header: EditorHeader,
  updateHeader: EditHeader,
): HTMLElement {
  return edField(
    "radius",
    edSlider(
      header.r,
      { min: 4, max: 120, step: 1, t: "num", unit: " m" },
      (radius) =>
        updateHeader((draft) => {
          draft.r = radius;
        }, AREA_SLIDER_COMMIT_DELAY_MS),
    ),
  );
}

function edAreaCentreField(
  header: EditorHeader,
  updateHeader: EditHeader,
): HTMLElement {
  const row = document.createElement("div");
  row.className = "ed-row2";
  const coordinateInput = (
    value: number,
    label: string,
    set: (draft: EditorHeader, value: number) => void,
  ) =>
    edNum(
      value,
      -AREA_COORDINATE_LIMIT,
      AREA_COORDINATE_LIMIT,
      1,
      (next) =>
        updateHeader(
          (draft) => set(draft, next),
          AREA_COORDINATE_COMMIT_DELAY_MS,
        ),
      label,
    );
  row.appendChild(
    coordinateInput(header.x, "east", (draft, x) => {
      draft.x = x;
    }),
  );
  row.appendChild(
    coordinateInput(header.z, "south", (draft, z) => {
      draft.z = z;
    }),
  );
  return edField("centre", row);
}

function edAreaActions(area: EditorArea, header: EditorHeader): HTMLElement {
  const actions = document.createElement("div");
  actions.className = "ed-btns ed-foot";
  actions.innerHTML = `<button class="btn" data-a="go">Look at the middle</button><button class="btn danger" data-a="del">Delete this area…</button>`;
  actions.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    if (button.dataset.a === "go") {
      edFly(header.x, header.z, Math.max(30, header.r * 1.6));
    }
    if (button.dataset.a === "del") edConfirmDelete(area);
  });
  return actions;
}
