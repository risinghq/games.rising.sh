// The DOM kit the Giant tabs build with: segmented controls, rows, typed inputs and buttons, and the tab part shape.
import { el } from "../dom.js";
import type { Child, Props } from "../dom.js";
import type { State } from "../../sim/types.js";

/** A segmented control item: an id, its label and an optional sub-line. */
export type SegItem = readonly [
  id?: string | undefined,
  txt?: string,
  sub?: string,
];
/** What a tab returns: nodes to mount plus a sync run on every state change. */
export interface Part {
  node: HTMLElement;
  sync?: (s: State) => void;
}
/** Mount a node in a tab and remember its sync. */
export type Add = (node: HTMLElement, sync?: (s: State) => void) => HTMLElement;
/** The seg controls' return value, element and sync. */
export type Seg = ReturnType<typeof seg>;

/** A tab's parts list and the `add` that fills it. */
export function tabParts() {
  const list: Part[] = [];
  const add: Add = (node, sync) => {
    list.push({ node, sync });
    return node;
  };
  return { list, add };
}

export const seg = (
  items: readonly SegItem[],
  onPick: (id: string) => void,
  control?: string | null,
) => {
  const box = el("div.seg.giant-seg", {
    role: "group",
    data: control ? { control } : null,
  });
  for (const [id, txt, sub] of items)
    box.append(
      el(
        "button",
        { data: { id }, onclick: () => onPick(id ?? "") },
        el(
          "span",
          {},
          el("b", { text: txt }),
          sub ? el("small", { text: sub }) : null,
        ),
      ),
    );
  return {
    el: box,
    sync: (
      cur: string | undefined,
      dis: Record<string, boolean | undefined> = {},
    ) =>
      box.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("on", b.dataset.id === cur);
        b.disabled = !!dis[b.dataset.id ?? ""];
      }),
  };
};
export const row = (
  title: string,
  desc: Child,
  right: Child,
  control?: string,
) =>
  el(
    "div.giant-row",
    { data: control ? { control } : null },
    el("div.grow", {}, el("div.title", { text: title }), desc),
    right,
  );
export const inputEl = (
  sel: string,
  props?: Props | null,
): HTMLInputElement => {
  const n = el(sel, props);
  if (!(n instanceof HTMLInputElement))
    throw new Error(`ui: ${sel} is not an input`);
  return n;
};
export const btnEl = (
  sel: string,
  props?: Props | null,
  ...kids: Child[]
): HTMLButtonElement => {
  const n = el(sel, props, ...kids);
  if (!(n instanceof HTMLButtonElement))
    throw new Error(`ui: ${sel} is not a button`);
  return n;
};
export const toggle = (on: boolean, onclick: () => void, labelText: string) =>
  el("button.toggle", {
    class: on ? "on" : null,
    role: "switch",
    "aria-label": labelText,
    onclick,
  });
