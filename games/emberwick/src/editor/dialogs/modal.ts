// ---- editor dialogs: the modal sheet -------------------------------------------------------------------
import { $ } from '../../ui/shared.js';
import { EDIT } from '../types_state.js';


// Opens the editor's modal with a title and an HTML body; returns the body element.
export function edModal(title: string, html: string, wide?: boolean) {
  const modal = $("edModal");
  modal.querySelector(".ed-mtitle")!.textContent = title;
  const body = modal.querySelector(".ed-mbody")!;
  const inner = document.createElement("div");
  inner.innerHTML = html;
  body.replaceChildren(inner);
  modal.querySelector(".ed-sheet")!.classList.toggle("wide", !!wide);
  modal.hidden = false;
  EDIT.modal = true;
  return inner;
}

export function edCloseModal() {
  const modal = $("edModal");
  if (modal) modal.hidden = true;
  EDIT.modal = false;
}
