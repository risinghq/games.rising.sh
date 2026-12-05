import { escH } from "../../core/shared.js";
import type { EditorKind } from "../../areas/types.js";
import { edIcon } from "../ui_assets.js";

export function edAppendKindHeader(box: HTMLElement, kind: EditorKind): void {
  const header = document.createElement("div");
  header.className = "ed-ihead";
  header.innerHTML = `<span class="ed-iicon">${edIcon(kind.icon)}</span><div><div class="ed-ikind">${escH(kind.label)}</div><div class="ed-idesc">${escH(kind.desc)}</div></div>`;
  box.appendChild(header);
}
