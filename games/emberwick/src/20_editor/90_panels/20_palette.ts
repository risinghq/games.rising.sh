// ---- the palette of things to place ------------------------------------------------------------

function edBuildPalette(list: HTMLElement) {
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
    if (EDIT.tool && edIsCompactLayout()) $("editor").classList.remove("pal-on");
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

function edWirePaletteSearch(list: HTMLElement) {
  $("edSearch").addEventListener("input", (e) => {
    const query = (e.target as HTMLInputElement).value.trim().toLowerCase();
    for (const item of list.querySelectorAll<HTMLElement>(".ed-item")) {
      item.hidden = !!query && !edKindMatchesSearch(AK[item.dataset.kind!], query);
    }
    for (const section of list.querySelectorAll<HTMLElement>(".ed-cat")) {
      const items = [...section.querySelectorAll<HTMLElement>(".ed-item")];
      section.hidden = !items.some((item) => !item.hidden);
    }
  });
}
