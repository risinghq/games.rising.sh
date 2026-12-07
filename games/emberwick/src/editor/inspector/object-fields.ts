import { entriesOf } from "../../core/shared.js";
import type { EditorKind, EditorObject } from "../../areas/types.js";
import { aprops } from "../../areas/text/write.js";
import { EDIT } from "../types-state.js";
import { edField, edInput, edNum, edSlider } from "./controls/basic.js";
import { edChoice } from "./controls/choice-color.js";
import { edRot } from "./controls/rotation.js";
import type { EditorObjectUpdate } from "./index.js";
import { edCreateObjectPropertyControl } from "./property-controls.js";

export function edAppendObjectNameFields(
  fields: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  if (kind.variants) {
    const variantControl = edChoice(
      kind.variants,
      object.variant || kind.def,
      (variant) => {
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
      },
    );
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

export function edAppendObjectPlacementFields(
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
    const rotationControl = edRot(
      (object.p.rot as number | undefined) || 0,
      (rotation) => {
        update((draft) => {
          if (rotation) draft.p.rot = rotation;
          else delete draft.p.rot;
        }, 120);
      },
    );
    fields.appendChild(edField("rot", rotationControl));
  }

  if (kind.scale) {
    const scale = kind.scale;
    const scaleControl = edSlider(
      object.p.scale ?? (scale.def as number),
      scale,
      (value) =>
        update((draft) => {
          draft.p.scale = value;
        }, 250),
    );
    fields.appendChild(edField("scale", scaleControl));
  }

  const liftSpec = kind.keys.y;
  if (kind.lift && liftSpec) {
    const liftControl = edSlider(
      (object.p.y as number | undefined) ?? 0,
      liftSpec,
      (height) =>
        update((draft) => {
          if (height) draft.p.y = height;
          else delete draft.p.y;
        }, 250),
    );
    fields.appendChild(edField("lift", liftControl));
  }
}

export function edAppendObjectPropertyFields(
  fields: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  const properties = aprops(object);

  for (const [key, spec] of entriesOf(kind.props)) {
    if (key === "roam" && properties.mode !== "wander") continue;
    if (key === "route" && properties.mode !== "patrol") continue;

    const control = edCreateObjectPropertyControl(
      object,
      key,
      spec,
      properties[key],
      update,
    );
    if (!control) continue;

    const label = spec.label || key;
    const isWide = spec.t === "lines" || spec.t === "script";
    fields.appendChild(edField(label, control, isWide));
  }
}
