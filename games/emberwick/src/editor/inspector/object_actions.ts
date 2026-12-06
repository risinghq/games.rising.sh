import type { EditorObject } from "../../areas/types.js";
import { edFly } from "../camera_pick.js";
import { edDeleteSel, edDuplicate, edSnap } from "../objects/index.js";
import { edSelHandle } from "../selection.js";
import { edField } from "../inspector_controls/basic.js";
import type { EditorObjectUpdate } from ".//index.js";

export function edAppendMultiPointControls(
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

export function edAppendObjectActions(box: HTMLElement): void {
  const buttons = document.createElement("div");
  buttons.className = "ed-btns ed-foot";
  buttons.innerHTML = `<button class="btn" data-a="dup" title="Ctrl+D">Duplicate</button><button class="btn" data-a="focus" title="F">Look at it</button><button class="btn danger" data-a="del" title="Delete">Remove</button>`;
  buttons.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;

    if (button.dataset.a === "dup") edDuplicate();
    if (button.dataset.a === "del") edDeleteSel();
    if (button.dataset.a === "focus") {
      const handle = edSelHandle();
      if (handle?.anchor)
        edFly(
          handle.anchor.x,
          handle.anchor.z,
          Math.max(14, handle.anchor.r * 4),
        );
    }
  });
  box.appendChild(buttons);
}
