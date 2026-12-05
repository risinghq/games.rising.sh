// What the Giant's decision cards share: the head, a choice button and the answer.
import { el } from "../../dom.js";
import { portraitEl } from "../../dialog.js";
import type { State, Card } from "../../../sim/types.js";
import type { Api } from "../../types.js";

export function head(
  box: HTMLElement,
  s: State,
  api: Api,
  d: { speaker?: string; eyebrow?: string; title: string },
) {
  box.append(
    el(
      "div.head",
      {},
      d.speaker ? portraitEl(api, d.speaker, s) : null,
      el(
        "div",
        {},
        d.eyebrow ? el("div.eyebrow", { text: d.eyebrow }) : null,
        el("h2", { text: d.title }),
      ),
    ),
  );
}
export const choiceBtn = (
  ch: { primary?: boolean; label: string; sub?: string },
  onclick: () => void,
  cls?: string | null,
) =>
  el(
    "button.choice",
    {
      class: [ch.primary ? "primary" : "", cls || ""].join(" ").trim() || null,
      onclick,
    },
    el("b", { text: ch.label }),
    ch.sub ? el("span", { text: ch.sub }) : null,
  );
export const answer = (
  api: Api,
  card: Card,
  choice: string | null | undefined,
  extra: { name?: string } = {},
) =>
  api.dispatch({
    type: "card/answer",
    id: card.id,
    choice: choice ?? undefined,
    ...extra,
  });
