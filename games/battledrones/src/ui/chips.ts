import { anchorBlocker, modeProgress } from "../sim/goliath";
import type { Unit, World } from "../sim/types";
import { sfx } from "../core/audio";
import { goliathMode } from "./goliath-state";
import type { HudApi } from "./hud";

export type Chip = {
  id: string;
  label: string;
  cls?: string;
  on: () => void;
  active?: boolean;
};

export interface ChipRow {
  /** Show these chips, rebuilding the buttons only when their shape changes. */
  render(list: Chip[]): void;
  goliathChip(gs: Unit[], narrow: boolean): Chip | null;
}

/** The row of context chips above the dock (select army, sell, anchor, ...). */
export function createChips(
  chipsEl: HTMLElement,
  api: HudApi,
  w: World,
): ChipRow {
  let lastChipKey = "";
  let lastChipShape = "";
  /** The class each chip was last given (so a refused tap's "nope" shake survives a label tick). */
  let chipCls: string[] = [];
  const chipClass = (c: Chip) =>
    `chip ${c.cls ?? ""} ${c.active ? "active" : ""}`;
  /** The chips as last rendered: a tap runs the current chip's action (one updated in place may now do something else). */
  let chipList: Chip[] = [];
  function renderChips(list: Chip[]): void {
    chipList = list;
    const key = list
      .map((c) => c.id + (c.active ? "*" : "") + (c.cls ?? "") + c.label)
      .join("|");
    if (key === lastChipKey) return;
    lastChipKey = key;
    // same chips, only a label or style ticked (the call-wave bonus, ✓ Place
    // turning ⚠ Blocked): update in place so a tap in progress isn't lost to a rebuilt button
    const shape = list.map((c) => c.id + (c.active ? "*" : "")).join("|");
    if (shape === lastChipShape && chipsEl.children.length === list.length) {
      list.forEach((c, i) => {
        const el = chipsEl.children[i] as HTMLElement;
        if (el.textContent !== c.label) el.textContent = c.label;
        const cls = chipClass(c);
        if (chipCls[i] !== cls) el.className = chipCls[i] = cls;
      });
      return;
    }
    lastChipShape = shape;
    chipCls = list.map(chipClass);
    chipsEl.innerHTML = "";
    list.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = chipClass(c);
      b.dataset.id = c.id;
      b.textContent = c.label;
      b.addEventListener("click", () => {
        sfx.play("click", 0.5);
        chipList[i]?.on();
      });
      chipsEl.appendChild(b);
    });
  }

  /** Shake chip `id` with a buzz: that tap was refused. */
  function nope(id: string): void {
    sfx.play("deny", 0.6);
    const el = chipsEl.querySelector<HTMLElement>(`.chip[data-id="${id}"]`);
    if (!el) return;
    el.classList.remove("nope");
    void el.offsetWidth;
    el.classList.add("nope");
  }

  /**
   * The selected Goliaths' chip, one id through every state so it updates in
   * place: ⚓ Anchor (or ⚠ why it can't here, which says so and shakes), ⇡ Pack
   * up once anchored, and a progress readout while digging in or packing up
   * (the G key does the same). On a narrow phone the progress is short ("⚓
   * 40%": the panel above says it in full) and a reason wraps onto two lines,
   * so the row stays one row. Null with no Goliath on the ground selected.
   */
  function goliathChip(gs: Unit[], narrow: boolean): Chip | null {
    if (gs.length === 0) return null;
    const ctrl = api.ctrl;
    const walking = gs.filter((g) => g.goliath!.mode === "walking");
    if (walking.length > 0) {
      // (any one that can dig in makes it ⚓ Anchor: those that can, do)
      const why = walking.every((g) => anchorBlocker(w, g))
        ? anchorBlocker(w, walking[0]!)
        : null;
      if (why)
        return {
          id: "anchor",
          label: `⚠ ${why}`,
          cls: "anchor bad",
          on: () => (ctrl.toggleAnchor(), nope("anchor")),
        };
      return {
        id: "anchor",
        label: "⚓ Anchor",
        cls: "anchor go",
        on: () => ctrl.toggleAnchor(),
      };
    }
    if (gs.some((g) => g.goliath!.mode === "anchored"))
      return {
        id: "anchor",
        label: "⇡ Pack up",
        cls: "anchor",
        on: () => ctrl.toggleAnchor(),
      };
    // digging in or packing up: progress only (the one furthest from done)
    const slow = gs.reduce((a, b) =>
      modeProgress(b) < modeProgress(a) ? b : a,
    );
    const short = `${slow.goliath!.mode === "packing" ? "⇡" : "⚓"} ${Math.floor(modeProgress(slow) * 20) * 5}%`;
    return {
      id: "anchor",
      label: narrow ? short : goliathMode(slow),
      cls: "info",
      on: () => {},
    };
  }

  return { render: renderChips, goliathChip };
}
