// ---- the palette of things to place ------------------------------------------------------------
import { valuesOf } from "../../core/shared.js";
import { $ } from "../../ui/shared.js";
import type { EditorKind } from "../../areas/types.js";
import { ACATS } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import { EDIT } from "../types-state.js";
import { edIcon } from "../ui-assets.js";
import { edSetTool } from "../objects/index.js";
import { edIsCompactLayout } from "./touch.js";

export function edBuildPalette(list: HTMLElement) {
  for (const category of ACATS) {
    const section = document.createElement("section");
    section.className = "ed-cat";
    section.innerHTML = `<h3>${category}</h3>`;
    const grid = document.createElement("div");
    grid.className = "ed-grid";
    for (const kind of valuesOf(AK)) {
      if (kind.cat === category) grid.appendChild(edPaletteButton(kind));
    }
    section.appendChild(grid);
    list.appendChild(section);
  }
}

function edPaletteButton(kind: EditorKind): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "ed-item";
  button.dataset.kind = kind.name;
  button.title = kind.desc;
  button.innerHTML = `${edIcon(kind.icon)}<span>${kind.label}</span>`;
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => {
    edTogglePaletteTool(kind);
    button.blur();
    if (EDIT.tool && edIsCompactLayout())
      $("editor").classList.remove("pal-on");
  });
  return button;
}

function edTogglePaletteTool(kind: EditorKind) {
  if (EDIT.tool && EDIT.tool.kind === kind.name) {
    edSetTool(null);
    return;
  }
  const variant = kind.variants ? EDIT.lastVar?.[kind.name] || kind.def : null;
  edSetTool({ kind: kind.name, variant });
}

function edKindMatchesSearch(kind: EditorKind, query: string): boolean {
  return (
    kind.name.includes(query) ||
    kind.label.toLowerCase().includes(query) ||
    kind.desc.toLowerCase().includes(query) ||
    (kind.variants || []).some((v) => v.includes(query))
  );
}

export function edWirePaletteSearch(list: HTMLElement) {
  $("edSearch").addEventListener("input", (e) => {
    const query = (e.target as HTMLInputElement).value.trim().toLowerCase();
    for (const item of list.querySelectorAll<HTMLElement>(".ed-item")) {
      const kind = AK[item.dataset.kind!];
      item.hidden = !!query && !!kind && !edKindMatchesSearch(kind, query);
    }
    for (const section of list.querySelectorAll<HTMLElement>(".ed-cat")) {
      const items = [...section.querySelectorAll<HTMLElement>(".ed-item")];
      section.hidden = !items.some((item) => !item.hidden);
    }
  });
}
