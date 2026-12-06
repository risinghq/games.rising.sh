// The inspector's edit callbacks call into objects.ts, and objects.ts redraws the inspector after
// an edit. objects.ts calls through this slot so the two modules do not import each other.
// inspector/index.ts fills the slot at load.
let render: () => void = () => {};

export function bindInspectorRender(draw: () => void): void {
  render = draw;
}

export function renderInspectorSlot(): void {
  render();
}
